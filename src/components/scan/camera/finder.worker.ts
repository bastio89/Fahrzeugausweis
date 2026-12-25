import { runFinderTask, type FinderTask } from "./finder-tasks";

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ id: number; task: FinderTask }>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = ({ data: { id, task } }) => {
  const result = runFinderTask(task);
  scope.postMessage({ id, result }, result && "data" in result ? [result.data.buffer] : []);
};
