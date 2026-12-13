# 耀斑 · 逐日

以白厄的第一人称视角穿越黑潮，在纳努克的注视下迎战焚风。积攒火种化身神厄，用陨石与终击结束这场决斗。

**横屏更新**　Android 打开即横屏，支持左右两种横握方向。原 1.0（构建 1）可直接覆盖安装本版（构建 2）。编号重置前的旧包不能直接降级，卸载会清除本地存档。触屏浏览器不能旋转系统界面时，游戏会在页面内横向显示。

| 平台 | 下载与使用 |
| --- | --- |
| Android 8.0+ | [安装 APK](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare.apk) · 需要支持 WebGL 2 的系统 WebView |
| Windows 10 / 11 x64 | [下载 EXE 安装程序](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare-Setup.exe) · 使用默认浏览器运行，再次启动安装程序可修复或卸载 |
| 电脑免安装版 | [下载离线 HTML](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare.html) · 保存后用 Edge 或 Chrome 打开 |
| 开发者 | [精简源码包](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare-Source.zip) · 含素材、构建脚本、安装器源码与测试，不含签名私钥 |

**[实战宣传片 · 1080p](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare-Trailer.mp4)　·　[十张实机截图](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare-Screenshots.zip)　·　[SHA-256 校验](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/SHA256SUMS.txt)**

Windows 安装器未使用商业代码签名证书，尚未在 Windows 实机验证。Android 版沿用内部测试签名。游戏含强光、频闪和镜头震动，首次游玩可先在设置中调整画质和镜头动效。

本项目是《崩坏：星穹铁道》非官方同人作品。角色、美术、短片与音乐的权利归原权利人。请勿将本项目视作对这些素材的再授权。

## 实战画面

[![穿越黑潮，抬头望向天隙](https://raw.githubusercontent.com/w2334681436-wang/phainon-flare/main/images/charge.jpg)](https://github.com/w2334681436-wang/phainon-flare/releases/download/v1.0/Flare-Trailer.mp4)

| 连击突破 | 空中交锋 |
| --- | --- |
| ![连击](images/flurry.jpg) | ![交锋](images/crossed.jpg) |
| ![焚风](images/weave.jpg) | ![陨石](images/meteor.jpg) |

[浏览全部图片](images) · [操作、天赋、构建指南与素材署名](GUIDE.md) · [验证记录](QA.md)

## 本地构建

在包含 package.json 的目录使用 Node.js 22 运行以下命令。

```sh
npm ci
npm run build
npm test
```

生成的 Flare.html 可以直接离线打开。Android 构建请参阅 [GUIDE.md](GUIDE.md)。要生成 Windows x64 安装器，在安装有 GCC、GNU binutils（含 i386pep 链接支持）的 x86-64 Linux 环境中执行 `bash windows/build.sh`。输出位于 out 目录。

如只需源码，请使用上方精简源码包。GitHub 自动生成的归档可能包含用于发布的附件分片。
