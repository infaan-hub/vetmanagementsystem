import { resourceHandlers } from "@/lib/resources";

const h = resourceHandlers("documents");
export const GET = h.GET_ONE;
export const PATCH = h.update;
export const PUT = h.update;
export const DELETE = h.DELETE;
