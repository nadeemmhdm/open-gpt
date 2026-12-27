/** True when the failure came from the GPU (lost device, driver or memory), so CPU can retry. */
export function isGpuFailure(message: string): boolean {
  return /device (was )?lost|mapAsync|GPUBuffer|webgpu|OrtRun|out of memory/i.test(message);
}
