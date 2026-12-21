<p align="center"><strong>AI 创意实验　 /　 CAMERA AR</strong></p>

<h1 align="center">WEB SHIFT · 蛛网觉醒</h1>

<p align="center">举起双手，在指尖拉出一张网。再换个手势，让蛛丝从掌心冲上去。</p>

<p align="center"><strong><a href="https://xuanerxx777.github.io/webshift-ar/">打开在线体验 ↗</a></strong>　 · 　<a href="#gestures">手势指南</a>　 · 　<a href="#local">本地运行</a></p>

[![Web Shift 特效演示，战衣随手势移动，蛛网在掌心上方展开](docs/shot.jpg)](https://xuanerxx777.github.io/webshift-ar/)

这是一个用摄像头玩的浏览器实验。第一次打开，点 **预览特效** 就能看完四个动作。想自己试，点 **开启摄像头**，往后退一点，让头、双肩、手肘和指尖都留在画面里。

不用注册，也不用安装应用。摄像头画面在自己的浏览器里处理。只有点相机图标时，才会把当前画面保存到本机。

<a id="gestures"></a>

## 01　第一次玩，先试着把网拉长

双手举过肩膀，慢慢向两边分开。一只手抬高，另一只手放低，再动一动指尖。留意中间那几根细丝，手一靠近，它们就松下来。

| 想做什么 | 对着镜头怎么做 | 画面里会发生什么 |
| --- | --- | --- |
| 双手织网 | 举起双手，张开手指 | 银色丝束连住指尖，随手距收紧、下垂 |
| 穿上战衣 | 单手掌心朝前，伸出食指和小指，收起中指和无名指 | 面罩、战衣和手套出现，跟着身体移动 |
| 发射蛛网 | 先张开手，把手放到画面下半部，再做一次刚才的手势 | 蛛丝从掌根向上射出，张成一张不规则的网 |
| 解除变身 | 一只手握拳，保持约一秒 | 进度走满，战衣消退 |

**第二次没射出来？** 先松开手指，再做一次。保持同一个手势只会触发一次。手腕往左或往右偏一点，试着把网送到画面两侧。

![公开网站首页，包含开启摄像头、预览特效和四张可点选的手势卡片](docs/home.jpg)

点首页下方任意一张手势卡片，可以单独看这个动作。上图是线上首页，文中的战衣画面来自内置演示。

## 02　把一次发射拆成六帧

![从掌根喷出、向上分叉、在上方铺展成网的六个瞬间](docs/spray.jpg)

我想保留的是手刚动、丝就先冲出去的那一下。最先离开掌心的是一小束亮丝。它往上走，分出几根长短不同的支线，横向的细丝再把它们连起来。每次展开的轮廓都会有些不同。

还有两个细节，打开摄像头更容易看出来。

- **单独弯一根手指。** 每只手取 21 个关键点，手套按指节绘制。转一下手腕，掌根的发射点也会跟着转。
- **把脸转向窗边。** 程序从画面里采样光线，用它调整战衣两侧的明暗和色温。侧脸角度太大或双手互相遮挡时，局部贴合会有偏差。

## 03　代码从哪里看

| 如果你想改 | 从这里开始 |
| --- | --- |
| 手势识别、抖动和触发时机 | [motion.ts](src/ar/motion.ts) · [交互测试](tests/interaction.test.mjs) |
| 蛛网的弧度、分叉和展开速度 | [silk.ts](src/ar/silk.ts) |
| 战衣、手套和环境光 | [suit.ts](src/ar/suit.ts) · [materials.ts](src/ar/materials.ts) · [light.ts](src/ar/light.ts) |
| 摄像头、镜像和追踪 | [camera.ts](src/ar/camera.ts) · [geometry.ts](src/ar/geometry.ts) · [detect.ts](src/ar/detect.ts) |

React 和 TypeScript 负责界面与交互。MediaPipe 在浏览器中追踪人脸、上半身和双手。双手有独立的工作线程，身体识别较慢时，手势仍能单独更新。Canvas 2D 把摄像头、战衣、蛛网和粒子合成到同一帧。

<a id="local"></a>

## 04　自己跑起来

建议使用 Node.js 22.13 或更新版本。

```sh
git clone https://github.com/xuanerxx777/webshift-ar.git
cd webshift-ar
npm ci
npm run dev
```

| 命令 | 用途 |
| --- | --- |
| `npm test` | 检查手势、镜像、发射方向与解除变身 |
| `npm run build` | 检查类型并生成 `dist/` 生产包 |
| `npm start` | 在本机预览已构建的生产包 |
| `npm run offline` | 在项目上一级目录生成可用 Chrome 打开的单文件离线版 |

首次开启摄像头需要加载模型。遇到授权问题，可以先用预览模式，再检查浏览器和系统的摄像头权限。自行部署请使用 HTTPS，保留生产包的目录结构。本仓库的 GitHub Pages 从 `main` 分支的 `docs/` 发布，更新时将 `dist/` 的内容同步到 `docs/`，保留说明文件与截图。

[模型与素材说明](docs/ART.md)　·　[第三方组件许可](THIRD_PARTY_NOTICES.txt)　·　[回到在线体验 ↗](https://xuanerxx777.github.io/webshift-ar/)
