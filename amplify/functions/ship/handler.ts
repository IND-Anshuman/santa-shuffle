import { resolver } from "../_common";
import { shipmentProof, shipments } from "./look";
import { remindShippers, saveProof, setReceived, setShipped } from "./post";

export const handler = resolver({
  setShipped,
  saveProof,
  setReceived,
  shipments,
  shipmentProof,
  remindShippers,
});
