# @pangza/core

Pangza 框架核心包：`Application`、IoC、HTTP 装饰器、配置（`@Value` / YAML）、Logger、Json、Exception、统一响应与路由管道。

## 文档

https://pangza-express-admin.pages.dev/

## 安装

```bash
npm i @pangza/core express inversify reflect-metadata
```

```ts
import { Application, Controller, GetMapping, Logger } from "@pangza/core";

Application.registry(Logger({ level: "info" }))
  .scan(__dirname)
  .start();
```
