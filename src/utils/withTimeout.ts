/** promise 가 ms 안에 끝나지 않으면 reject 한다. 끝나지 않을 수 있는 네이티브 호출(위치 등)에 쓴다. */
export default function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);

    promise.then(resolve, reject).finally(() => clearTimeout(timeoutId));
  });
}
