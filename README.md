# 棕色尘埃2 · 攻略配队与自动配装助手

一个可直接部署到 **GitHub Pages** 的纯静态网页工具，搭配 **GitHub Actions** 每天自动抓取最新攻略（GameKee 棕色尘埃2 Wiki + `browndust2.wiki`），根据你录入的**已有服装（含突破/潜能）**与**共享装备库**，自动计算最佳阵容并**分配每人该穿哪 5 件装备**。

> **合规声明**：本工具为纯浏览器端静态网页，仅与公开攻略网站交互，**与游戏客户端零交互**，不读内存、不注入、不模拟点击。终点为剪贴板复制，请在游戏内手动摆阵与换装。

## 核心功能

1. **自动抓取最新攻略（GitHub Actions）**
   - 通过 GameKee 公开 API + CDN JSON 抓取全部 88 位角色、193+ 套服装（含 `+0~+5`/满潜 SP/CD、减费突破点、四维分场景评级、抽取建议）、180+ 套带行动顺序的推荐阵容、150+ 件装备图鉴与装备指南。
   - 每天定时自动更新，也可在 GitHub Actions 页面点击「Run workflow」随时手动刷新。
2. **共享装备库 + 自动计算「谁穿哪件」**
   - 只需录入全账号共享的 5 部位装备（武器/盔甲/头盔/饰品/手套）、品质（UR1~UR4/专武/魔兽装）、词条数值与精炼分。
   - 配队时使用 5 部位精确最大权分配算法：专武自动绑定专属角色、同一件装备绝不重复分给同队两人、主 C 优先拿最优暴伤/攻魔词条并结合队内暴率拐防溢出、辅助优先穿生存装。
3. **双模式最佳阵容计算器**
   - **智能自动配队 + 自动分装**：按目标玩法（推图/塔、魔物追踪者、镜中之战进攻/防守、末日之书、公会战）、物理/魔法偏好、敌方属性与 SP 预算，结合你的服装练度与共享装备库联合求解最优组合，并按「增伤/暴率拐 → 易伤/连锁 → 主 C」自动排轴。
   - **攻略阵容匹配 + 自动分装**：对照最新攻略阵容库计算匹配度与真实 SP 消耗，缺人时从你已有盒子中自动推荐同职能平替，并为全队自动分装。
4. **一键复制 & 本地数据备份**
   - 支持「纯名单」「带要点」「阵容 + 5 部位配装清单」三种格式一键复制。
   - 服装库与装备库保存在浏览器 `localStorage`，支持随时导出/导入 JSON 备份，断网可用。

## 如何发布到 GitHub（免费上线）

1. 在 GitHub 新建一个仓库（例如 `bd2-assistant`）。
2. 将本项目推送到仓库 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "init: BD2 assistant"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/bd2-assistant.git
   git push -u origin main
   ```
3. 在 GitHub 仓库页面打开 **Settings → Pages**：
   - **Source** 选择 **GitHub Actions**。
4. 打开 **Settings → Actions → General**：
   - 在 **Workflow permissions** 中勾选 **Read and write permissions**（用于自动提交每天抓取的最新 JSON 数据）。
5. 进入 **Actions** 标签页，等待工作流跑完后，即可通过 `https://<你的用户名>.github.io/bd2-assistant/` 访问！

## 本地开发

```bash
# 1. 手动更新最新攻略数据（可选，仓库内已含最新数据）
pip install -r scraper/requirements.txt
python3 scraper/fetch_all.py

# 2. 启动本地网页
npm install
npm run dev
```
