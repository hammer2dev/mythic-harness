// agent service 实例的 renderer-local 单调代次。
// 同一 workspace 的 service 换代时，注册表按对象身份只前进、不回退。
const generations = new WeakMap<object, number>();
let nextGeneration = 1;

export function agentServiceGeneration(agentService: object): number {
  const existing = generations.get(agentService);
  if (existing !== undefined) return existing;

  const generation = nextGeneration++;
  generations.set(agentService, generation);
  return generation;
}
