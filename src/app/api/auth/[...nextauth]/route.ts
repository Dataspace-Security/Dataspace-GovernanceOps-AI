import { toNextJsHandler } from "@/auth";
import { auth } from "@/auth";

export const { GET, POST, PATCH, PUT, DELETE } = toNextJsHandler(auth.handler);
