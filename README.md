# Port Atlas

![Port Atlas Logo](./public/localport-logo.png)

Port Atlas 是一个面向本地开发环境的端口与项目控制台，解决的不只是“某个端口被谁占用”，还包括：

- 这个端口属于哪个项目
- 这个项目是怎么启动的
- 能不能直接在一个界面里完成扫描、结束进程、按项目重启和补充配置

它适合本地多项目联调、端口冲突排查，以及对开发机常驻服务做持续整理和治理。

## 核心能力

- 扫描本机 TCP 监听端口
- 基于 `cwd`、命令行和项目标记文件自动识别项目
- 按项目聚合端口、PID 和启动命令
- 支持单进程结束 / 强制结束
- 支持项目级启动 / 停止 / 重启
- 支持手动补充项目名称、根目录、启动命令和备注
- 提供本地目录选择与路径定位能力
- 提供 3 套可切换的产品化原型界面

## 适用场景

- 同时运行多个前端、后端、网关或脚本时，快速盘点本机端口
- 排查 `3000`、`4173`、`4863`、`5173`、`8080`、`8000` 等端口冲突
- 让测试或联调同学按“项目”而不是按“终端窗口”重启服务
- 整理本机长期运行中的项目、临时脚本和孤儿进程

## 运行方式

Port Atlas 当前采用 `Web + Local Agent` 架构：

- 前端：React + Vite，负责展示项目视图、端口视图和配置面板
- 本地 Agent：Node.js HTTP 服务，负责扫描进程、识别项目和执行控制动作

开发模式下会同时拉起前端和本地 Agent，前端会自动连接到实际可用的 Agent 地址。

## 技术栈

- React 19
- TypeScript
- Vite
- Node.js

## 环境要求

- Node.js 18+
- npm 9+
- macOS
- 系统可用 `lsof`、`ps`
- 如需使用目录选择器，系统需可用 `swiftc`

当前版本主要面向 macOS。本地 Agent 依赖系统进程信息和一个原生目录选择辅助程序。

## 快速开始

安装依赖：

```bash
npm install
```

启动开发模式：

```bash
npm run dev
```

默认会启动：

- Web 客户端：`http://127.0.0.1:4173`
- Local Agent：`http://127.0.0.1:4863`

如果 `4863` 已被占用，Local Agent 会自动向后尝试可用端口，前端会跟随连接到新的地址。

如果你只想单独启动本地 Agent：

```bash
npm run server
```

生产构建：

```bash
npm run build
```

完整检查：

```bash
npm run check
```

## 常用脚本

```bash
npm run dev
npm run server
npm run build
npm run lint
npm run check
```

## 项目结构

- `src/`：前端界面与交互逻辑
- `src/App.tsx`：主界面与原型切换
- `src/portAtlasClient.ts`：前端对本地 Agent 的桥接层
- `server/index.mjs`：本地 HTTP Agent 入口
- `server/core/`：端口扫描、项目识别、项目控制、配置存储、路径相关能力
- `scripts/dev.mjs`：开发模式启动脚本，同时编排前端与 Agent
- `docs/PORT_ATLAS_PRODUCT_PLAN.md`：产品方案与 MVP 规划

## 项目识别策略

Port Atlas 会综合以下信号识别项目：

- 进程工作目录 `cwd`
- 进程命令行
- 项目标记文件：`package.json`、`pyproject.toml`、`Cargo.toml`、`go.mod`、`pom.xml`、`build.gradle` 等
- 用户手动保存的项目配置

识别到项目后，会尝试推断启动命令，例如：

- Node：`npm` / `pnpm` / `yarn` / `bun` 的 `dev`、`start`、`serve`
- Python：`python main.py`、`python app.py`、`python manage.py runserver`
- Rust：`cargo run`
- Go：`go run .`
- Java：`./gradlew bootRun`、`mvn spring-boot:run`

如果自动推断不够准确，可以在界面中手动覆盖 `launchCommand`。

## 本地数据

手动保存的项目配置默认写入：

```text
~/.port-atlas/port-atlas.projects.json
```

这部分数据用于补充自动识别结果，例如：

- 自定义项目名
- 启动命令
- 启动目录
- 备注

## 当前限制

- 当前版本主要面向 macOS
- 目前只覆盖 TCP 监听端口
- 复杂编排场景下，项目重启依赖手动补充的 `launchCommand`
- 目前仍偏原型 / MVP 阶段，界面与交互还会继续迭代

## Roadmap

- 提升项目识别与命令推断稳定性
- 支持更多运行时和项目类型
- 增加风险端口治理与规则提示
- 优化配置管理与持久化体验
- 补齐测试、打包与发布流程

## 开源说明

如果你准备把它接入自己的本地开发工具链，欢迎提 Issue 和 PR。

正式公开前建议继续补齐：

- `LICENSE`
- `CONTRIBUTING.md`
- `SECURITY.md`
- 截图或演示 GIF

## 文档

- 产品方案：[docs/PORT_ATLAS_PRODUCT_PLAN.md](/Users/chenjin/Documents/开发项目/port-atlas/docs/PORT_ATLAS_PRODUCT_PLAN.md)
