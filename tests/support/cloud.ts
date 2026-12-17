import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { Refused, Tables } from "./tables";
import { Vault } from "./vault";

export interface Call {
  operation: string;
  input: Record<string, unknown>;
}

interface Execution {
  name: string;
  input: string;
  isRunning: boolean;
}

class Workflows {
  executions: Execution[] = [];

  StartExecution({ name, input }: { name: string; input: string }) {
    if (!/^[\w-]{1,80}$/.test(name)) throw new Refused("InvalidName", name);
    const earlier = this.executions.find((execution) => execution.name === name);
    if (earlier && !(earlier.isRunning && earlier.input === input)) {
      throw new Refused("ExecutionAlreadyExists", name);
    }
    if (!earlier) this.executions.push({ name, input, isRunning: true });
    return { executionArn: name, startDate: 0 };
  }
}

const SERVICES: Record<string, "tables" | "vault" | "workflows"> = {
  DynamoDB_20120810: "tables",
  TrentService: "vault",
  AWSStepFunctions: "workflows",
};

const FORWARDED = ["authorization", "content-type", "x-amz-date", "x-amz-target"];

async function bodyOf(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString();
}

export class Cloud {
  tables = new Tables();
  vault = new Vault();
  workflows = new Workflows();
  calls: Call[] = [];
  private upstream = process.env.MOTO_URL;
  private lastForwarded: Promise<unknown> = Promise.resolve();
  private faults: { operation: string; refusal: Refused }[] = [];
  private interruptions: { operation: string; run: () => Promise<unknown> }[] = [];
  private server = createServer((request, response) => void this.reply(request, response));

  failNext(operation: string, type: string, detail: object = {}): void {
    this.faults.push({ operation, refusal: new Refused(type, "", detail) });
  }

  beforeNext(operation: string, run: () => Promise<unknown>): void {
    this.interruptions.push({ operation, run });
  }

  async open(): Promise<string> {
    await new Promise<void>((ready) => this.server.listen(0, "127.0.0.1", ready));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((closed) => this.server.close(closed));
  }

  private async reply(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const [service, operation] = String(request.headers["x-amz-target"]).split(".");
    const body = await bodyOf(request);
    this.calls.push({ operation, input: JSON.parse(body) as Call["input"] });
    const at = this.interruptions.findIndex((each) => each.operation === operation);
    if (at >= 0) await this.interruptions.splice(at, 1)[0].run();
    const { status, answer } = await this.answer(SERVICES[service], operation, body, request);
    response.writeHead(status, { "content-type": "application/x-amz-json-1.0" });
    response.end(answer);
  }

  private async forward(body: string, headers: IncomingMessage["headers"]) {
    const kept = FORWARDED.map((name) => [name, String(headers[name])]);
    const reply = await fetch(this.upstream as string, {
      method: "POST",
      headers: kept as [string, string][],
      body,
    });
    return { status: reply.status, answer: await reply.text() };
  }

  private async answer(
    service: "tables" | "vault" | "workflows",
    operation: string,
    body: string,
    { headers }: IncomingMessage,
  ): Promise<{ status: number; answer: string }> {
    const at = this.faults.findIndex((fault) => fault.operation === operation);
    try {
      if (at >= 0) throw this.faults.splice(at, 1)[0].refusal;
      if (this.upstream && service !== "workflows") {
        const forwarded = this.lastForwarded.then(() => this.forward(body, headers));
        this.lastForwarded = forwarded.catch(() => undefined);
        return await forwarded;
      }
      const target = this[service] as unknown as Record<string, (input: unknown) => object>;
      if (!target[operation]) throw new Refused("UnknownOperationException", operation);
      return { status: 200, answer: JSON.stringify(target[operation](JSON.parse(body))) };
    } catch (error) {
      const { type, message, detail } =
        error instanceof Refused ? error : new Refused("InternalServerError", String(error));
      return { status: 400, answer: JSON.stringify({ __type: type, message, ...detail }) };
    }
  }
}
