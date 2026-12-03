import { render, type TemplateResult } from "lit-html";
import { ComponentRenderFn } from "./component";
import { activeMatchboxOptions } from "./config";
import { attributeNameOf, toArgs, type Mapping, type Param, type Params } from "./params";

export const runtime = {
  currentController: null as (ReactivityController | null),
  currentHookIndex: 0
};

export type HooksCacheRecord<T> = {
  keys: any[],
  value: T,
}
export class ReactivityController {
  private _props: Record<string, unknown> = {};
  private _params: Params = {};
  private _attributes = new Map<string, { key: string; param: Exclude<Param<unknown>, { kind: "property" }> }>();
  private renderArgs: () => readonly unknown[];

  public hooksCache: HooksCacheRecord<any>[] = [];
  private stateDeps = new Set<Set<ReactivityController>>();

  /* Flag to make sure we only render when the component is hydrated, even when attributes are changed beforehand. */
  public isMounted = false;

  constructor(host: HTMLElement, root: ShadowRoot, renderFn: ComponentRenderFn, mapping: Mapping<unknown[]>);
  constructor(host: HTMLElement, root: ShadowRoot, renderFn: ComponentRenderFn, renderArgs: () => readonly unknown[]);
  constructor(
    public host: HTMLElement,
    public root: ShadowRoot,
    private renderFn: ComponentRenderFn,
    renderArgsSource: Mapping<unknown[]> | (() => readonly unknown[])
  ) {
    // There are no attributes for unregistered components
    if (typeof renderArgsSource === "function") {
      this.renderArgs = renderArgsSource;
      return;
    }

    const mapping = renderArgsSource;
    this._params = mapping.params;
    this.renderArgs = () => toArgs(mapping, this._props);
    for (const [key, param] of Object.entries(mapping.params)) {
      this._props[key] = param.defaultValue;
      if (param.kind !== "property") this._attributes.set(attributeNameOf(key, param), { key, param });
      this.defineProp(key);
    }
  }

  public performUpdate(): void {
    this.withRuntime((template, root) => render(template, root));
  }

    public untrackAll(): void {
    for (const subscribers of this.stateDeps) subscribers.delete(this);
    this.stateDeps.clear();
  }



  /** Called by a state's getter mid-render, so writing that state re-renders this component. */
  public track(subscribers: Set<ReactivityController>): void {
    subscribers.add(this);
    this.stateDeps.add(subscribers);
  }


  public handleAttributeChange(attributeName: string, raw: string | null): void {
    const attribute = this._attributes.get(attributeName);
    if (!attribute) return;

    const { key, param } = attribute;
    this.setProp(key, raw === null ? param.defaultValue : param.converter.parse(raw));
  }

  private setProp(key: string, value: unknown): void {
    const equalityCheck = this._params[key]?.equalityCheck ?? activeMatchboxOptions.defaultEqualityCheck;
    if (equalityCheck(this._props[key], value)) return;

    this._props[key] = value;
    this.performUpdate();
  }


  /** 
   * Returns whether the hydration succeeded. 
   * If not, the component needs to clear and render normally. */
  public performHydrate(): boolean {
    const hydrate = activeMatchboxOptions.hydrate;
    if (hydrate === null) return false;

    return this.withRuntime((template, root) => {
      try {
        const hydrated = hydrate(template, root);
        // console.log("[matchbox] hydration succeeded");
        return hydrated;
      } catch (error) {
        // Every private lit name hydration touches is renamed in production builds, so a
        // version whose shape we don't recognise must degrade to a render, not a blank page.
        console.error(`[matchbox] <${this.host.localName}> threw while hydrating, rendering instead`, this.host, error);
        return false;
      }
    }) ?? false;
  }

  private withRuntime<T>(commit: (template: TemplateResult, root: ShadowRoot) => T): T | undefined {
    if (!this.isMounted || !this.host.isConnected) return;

    const previousController = runtime.currentController;
    const previousHookIndex = runtime.currentHookIndex;

    // Lock the runtime focus onto this specific element instance
    runtime.currentController = this;
    runtime.currentHookIndex = 0;
    this.untrackAll();

    try {
      return commit(this.renderFn(...this.renderArgs()), this.root);
    } finally {
      // Always restore runtime focus, even if a rendering error throws
      runtime.currentHookIndex = previousHookIndex;
      runtime.currentController = previousController;
    }
  }

  /** Routes reads and writes of this prop on the element through _props, re-rendering on write. */
  private defineProp(name: string): void {
    const host = this.host as unknown as Record<string, unknown>;

    // A parent may have set this before the element upgraded, leaving an own property
    // that would otherwise shadow the accessor
    if (Object.prototype.hasOwnProperty.call(host, name)) {
      this._props[name] = host[name];
      delete host[name];
    }

    Object.defineProperty(host, name, {
      get: () => this._props[name],
      set: (value: unknown) => this.setProp(name, value),
      configurable: true,
      enumerable: true
    });
  }
}