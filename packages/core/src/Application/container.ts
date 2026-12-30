import "reflect-metadata";
import {
  Container as InversifyContainer,
  decorate,
  inject,
  injectable,
  type ServiceIdentifier,
} from "inversify";

/** 可 new 的类构造函数（主注入 Token） */
export type Ctor<T = any> = new (...args: any[]) => T;

/** design:paramtypes 里无法作为注入 Token 的类型 */
function isInjectableParamType(type: unknown): type is Ctor {
  if (typeof type !== "function") return false;
  if (
    type === Object ||
    type === Function ||
    type === String ||
    type === Number ||
    type === Boolean ||
    type === Array
  ) {
    return false;
  }
  return true;
}

/**
 * 基于 Inversify 的 IoC 门面。
 *
 * 约定：
 * - **主标识是类**：`Container.get(UserService)` / `@Resource(UserService)`
 * - **构造器可按类型自动注入**（需 emitDecoratorMetadata）：`constructor(readonly userService: UserService) {}`
 * - **字符串别名仅可选**：定时任务等 DB 配置的 beanName（`@Component("sysLogTask")`）
 * - 默认作用域：单例（Singleton）
 */
class AppContainer {
  /** 底层 Inversify 容器（一般业务代码用本门面即可） */
  readonly raw = new InversifyContainer({
    defaultScope: "Singleton",
  });

  /** 已绑定的类（按注册顺序，供 ApplicationInit / Destroy 扫描） */
  private readonly boundClasses: Ctor[] = [];

  /** 已做过 design:paramtypes → @inject 的类 */
  private readonly ctorAutoInjected = new WeakSet<Function>();

  /**
   * 确保类带 @injectable，并按 design:paramtypes 自动挂构造器 @inject(类)。
   * 这样可写 `constructor(readonly userService: UserService)`，无需再写 @Inject / @Resource。
   * 接口/类型擦除为 Object 的参数不会自动注入，请改用 `@Inject(Token)`。
   */
  ensureInjectable(ctor: Ctor): void {
    try {
      decorate(injectable(), ctor);
    } catch {
      // Already decorated / cannot decorate again
    }
    this.autoInjectConstructorParams(ctor);
  }

  /** 读取 TS 发射的 design:paramtypes，为每个类参数 decorate(inject(Type), ctor, index) */
  private autoInjectConstructorParams(ctor: Ctor): void {
    if (this.ctorAutoInjected.has(ctor)) return;
    this.ctorAutoInjected.add(ctor);

    const types =
      (Reflect.getMetadata("design:paramtypes", ctor) as unknown[]) ?? [];
    if (!types.length) return;

    types.forEach((type, index) => {
      if (!isInjectableParamType(type)) return;
      try {
        decorate(inject(type), ctor, index);
      } catch {
        // 已有 @Inject / 重复 decorate
      }
    });
  }

  /**
   * 按「类」绑定单例。
   * 重复 bind 同一类会跳过（扫描多次 require 安全）。
   */
  bindClass<T>(ctor: Ctor<T>): void {
    this.ensureInjectable(ctor);
    if (this.raw.isBound(ctor)) {
      return;
    }
    this.raw.bind(ctor).toSelf().inSingletonScope();
    this.boundClasses.push(ctor as Ctor);
  }

  /**
   * 按类绑定单例，并在首次解析时执行 activation（如 @ConditionOnProperty 灌配置）。
   * 若该类已被 @Component 等先 bindClass，则 rebind 挂上 activation（装饰器顺序无关）。
   */
  bindClassWithActivation<T>(
    ctor: Ctor<T>,
    activate: (instance: T) => T
  ): void {
    this.ensureInjectable(ctor);
    if (this.raw.isBound(ctor)) {
      this.raw
        .rebind(ctor)
        .toSelf()
        .inSingletonScope()
        .onActivation((_ctx: unknown, instance: T) => activate(instance));
      return;
    }
    this.raw
      .bind(ctor)
      .toSelf()
      .inSingletonScope()
      .onActivation((_ctx: unknown, instance: T) => activate(instance));
    this.boundClasses.push(ctor as Ctor);
  }

  /** 已绑定的类列表（注册顺序） */
  getBoundClasses(): Ctor[] {
    return [...this.boundClasses];
  }

  /**
   * 字符串别名 → 已绑定的类（同一单例）。
   * 仅用于调度任务 beanName 等必须按名字查找的场景。
   */
  bindAlias<T>(name: string, ctor: Ctor<T>): void {
    const key = name.trim();
    if (!key) {
      throw new Error("[Container] 别名不能为空");
    }
    this.bindClass(ctor);
    if (this.raw.isBound(key)) {
      return;
    }
    this.raw.bind(key).toService(ctor);
  }

  /**
   * 绑定常量（@Bean 工厂返回值）。
   * Token 可以是类、字符串或 Symbol。
   */
  bindConstant<T>(
    id: ServiceIdentifier | Ctor | string | symbol,
    value: T
  ): void {
    const key = id as ServiceIdentifier;
    if (this.raw.isBound(key)) {
      this.raw.rebind(key).toConstantValue(value);
      return;
    }
    this.raw.bind(key).toConstantValue(value);
  }

  /** 是否已绑定（类或别名） */
  has(id: ServiceIdentifier | Ctor): boolean {
    return this.raw.isBound(id as ServiceIdentifier);
  }

  /** 按类获取单例 */
  get<T>(ctor: Ctor<T>): T;
  /** 按字符串别名 / Symbol / @Bean Token 获取 */
  get<T = unknown>(id: string | symbol): T;
  get<T>(id: Ctor<T> | string | symbol): T {
    const key = id as ServiceIdentifier;
    if (!this.raw.isBound(key)) {
      const label =
        typeof id === "function" ? id.name || String(id) : String(id);
      throw new Error(`[Container] 未找到组件: ${label}`);
    }
    return this.raw.get(key) as T;
  }

  /** 测试用：清空全部绑定 */
  clear(): void {
    this.raw.unbindAll();
    this.boundClasses.length = 0;
  }
}

/** 进程内唯一容器 */
export const Container = new AppContainer();
