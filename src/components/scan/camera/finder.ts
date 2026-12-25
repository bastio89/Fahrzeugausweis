/**
 * Runs the document search in a web worker, so the frame on the camera picture
 * keeps moving smoothly while a picture is searched. Without a worker (old
 * browser, blocked script) the page does the work itself.
 */
import { runFinderTask, type FinderResult, type FinderTask } from "./finder-tasks";

export type Finder = {
  /** Hands the pixels over to the worker: do not use `task.image` afterwards. */
  run<T extends FinderTask>(task: T): Promise<FinderResult<T>>;
  close(): void;
};

export function createFinder(): Finder {
  type Waiting = { resolve: (value: never) => void; reject: (reason: Error) => void };
  const waiting = new Map<number, Waiting>();
  let lastId = 0;
  let worker: Worker | null = null;

  function stop(reason: string) {
    worker?.terminate();
    worker = null;
    for (const w of waiting.values()) w.reject(new Error(reason));
    waiting.clear();
  }

  try {
    worker = new Worker(new URL("./finder.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<{ id: number; result: never }>) => {
      waiting.get(data.id)?.resolve(data.result);
      waiting.delete(data.id);
    };
    // The task in progress is lost (its pixels went to the worker); the next one runs on the page.
    worker.onerror = () => stop("document finder: worker failed");
  } catch {
    worker = null;
  }

  return {
    run: <T extends FinderTask>(task: T) =>
      new Promise<FinderResult<T>>((resolve, reject) => {
        if (!worker) return resolve(runFinderTask(task) as FinderResult<T>);
        const id = ++lastId;
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, task }, [task.image.data.buffer]);
      }),
    close: () => stop("document finder: closed"),
  };
}
