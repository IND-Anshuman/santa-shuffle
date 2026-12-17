import { resolver } from "../_common";
import { createCircle } from "./create";
import { lobby } from "./lobby";
import { joinCircle, leaveCircle, setBought } from "./membership";
import { setRules } from "./rules";

export const handler = resolver({
  createCircle,
  joinCircle,
  leaveCircle,
  setBought,
  setRules,
  lobby,
});
