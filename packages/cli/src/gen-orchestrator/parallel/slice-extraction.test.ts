import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  listGoldenCaseNames,
  loadGoldenCase,
} from "../../testing/golden-cases.js";
import {
  executeGenerationWithOptions,
  type GenerationOptions,
} from "../orchestrator.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const testdataDir = join(__dirname, "../testdata");
const packageDir = join(__dirname, "../../..");

/**
 * Emits the package's sources once, so that the hundreds of workers these
 * tests start load plain JavaScript. A worker started with `--import tsx`
 * transforms its whole module graph again in its own thread, at about four
 * times the CPU of loading the emitted modules.
 */
async function emitSources(): Promise<string> {
  // Inside the package's node_modules, so that the emitted modules resolve
  // the package's dependencies.
  const cacheDir = join(packageDir, "node_modules/.cache");
  await mkdir(cacheDir, { recursive: true });
  const outDir = await mkdtemp(join(cacheDir, "slice-worker-"));
  const tsc = join(
    dirname(createRequire(import.meta.url).resolve("typescript/package.json")),
    "bin/tsc",
  );
  await promisify(execFile)(process.execPath, [
    tsc,
    "--project",
    join(packageDir, "tsconfig.json"),
    "--outDir",
    outDir,
    "--noCheck",
    "--declaration",
    "false",
    "--declarationMap",
    "false",
    "--sourceMap",
    "false",
  ]);
  return outDir;
}

let outDir: string | null = null;
let sliceWorker: GenerationOptions["sliceWorker"] | null = null;

beforeAll(async () => {
  outDir = await emitSources();
  sliceWorker = {
    url: pathToFileURL(join(outDir, "gen-orchestrator/parallel/worker.js")),
    execArgv: [],
  };
});

afterAll(async () => {
  if (outDir !== null) {
    await rm(outDir, { recursive: true, force: true });
  }
});

function getSliceWorker(): GenerationOptions["sliceWorker"] {
  if (sliceWorker === null) {
    throw new Error("the sources are emitted before the tests run");
  }
  return sliceWorker;
}

const missingWorker = new URL("./missing-worker.ts", import.meta.url);

const failingWorker = new URL(
  `data:text/javascript,${encodeURIComponent(`
    import { parentPort } from "node:worker_threads";
    parentPort.postMessage({ kind: "ready" });
    parentPort.postMessage({ kind: "error", error: new Error("worker failed") });
  `)}`,
);

describe.concurrent("extraction split into ranges of files", async () => {
  const caseNames = await listGoldenCaseNames(testdataDir);

  for (const caseName of caseNames) {
    it(`${caseName} gives the result of extracting in sequence`, async () => {
      const { generationConfig } = await loadGoldenCase({
        testdataDir,
        name: caseName,
      });
      const sliceWorker = getSliceWorker();

      const sequential = await executeGenerationWithOptions(generationConfig, {
        slices: 1,
        sliceWorker,
      });
      // One range per file: every file is extracted before the files
      // preceding it are.
      const split = await executeGenerationWithOptions(generationConfig, {
        slices: Number.MAX_SAFE_INTEGER,
        sliceWorker,
      });

      expect(split).toEqual(sequential);

      // Workers that cannot start leave their ranges to the main thread.
      const unstarted = await executeGenerationWithOptions(generationConfig, {
        slices: Number.MAX_SAFE_INTEGER,
        sliceWorker: { ...sliceWorker, url: missingWorker },
      });
      expect(unstarted).toEqual(sequential);
    });
  }

  it("reports the error of a worker that fails after starting", async () => {
    const { generationConfig } = await loadGoldenCase({
      testdataDir,
      name: "abstract-resolver-mixed",
    });

    await expect(
      executeGenerationWithOptions(generationConfig, {
        slices: Number.MAX_SAFE_INTEGER,
        sliceWorker: { url: failingWorker, execArgv: [] },
      }),
    ).rejects.toThrow("worker failed");
  });
});
