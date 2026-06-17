// Thin client-reachable wrappers. All implementation (helpers, supabaseAdmin,
// pdf-lib, AI calls, middleware) lives in mcq.impl.server.ts so this file's
// static imports stay client-safe; handler bodies are stripped from the
// client bundle by the createServerFn splitter.
import { createServerFn } from "@tanstack/react-start";

export const startMcqExtraction = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).startMcqExtraction(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const getExtractionJob = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).getExtractionJob(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const processMcqExtractionJob = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).processMcqExtractionJob(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const runMcqExtractionJob = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).runMcqExtractionJob(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const cancelMcqExtractionJob = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).cancelMcqExtractionJob(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const restartMcqExtractionJob = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).restartMcqExtractionJob(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const extractMcqsFromText = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).extractMcqsFromText(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const bulkInsertMcqsJson = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).bulkInsertMcqsJson(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const getRandomMcqs = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).getRandomMcqs(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const listMcqs = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).listMcqs(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const updateMcq = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).updateMcq(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const setMcqStatus = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).setMcqStatus(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const deleteMcq = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).deleteMcq(ctx.data === undefined ? undefined : { data: ctx.data });
});

export const getChapterStats = createServerFn({ method: "POST" }).inputValidator((data: any) => data).handler(async (ctx: any) => {
  const m = await import("./mcq.impl.server");
  return (m as any).getChapterStats(ctx.data === undefined ? undefined : { data: ctx.data });
});
