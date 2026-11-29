export function byId<T extends HTMLElement>(
  id: string,
  elementType: {new (): T}
): T;
export function byId(id: string): HTMLElement;
export function byId(
  id: string,
  elementType = HTMLElement
): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof elementType)) throw new Error(`Missing or invalid element #${id}`);
  return element;
}

export function findElement(selector: string, root: ParentNode = document): HTMLElement {
  const element = root.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw new Error(`Missing element ${selector}`);
  return element;
}
