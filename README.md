<<<<<<< HEAD
# deer
旅游日记
=======
# deer · 旅行记录

记录去过的旅行、规划下一趟旅程的微信小程序（Taro 4 + React + TypeScript + Less + 微信云开发）。

## 页面

- **首页** `pages/home/index`：个人信息（头像 / 昵称 / 宣言）、统计面板（去过城市 / 点亮省份 / 旅行记录 / 旅行天数）、足迹地图卡、下一趟旅程、最近旅行（横向滑动）、写记录 / 建规划入口
- **规划** `pages/plan/index`：搜索、状态筛选（全部 / 想法池 / 计划中 / 进行中）、规划卡片、悬浮新建
  - `pages/plan/edit`：新建 / 编辑规划（目的地、日期、预算拆分、同行人、标签、行前清单、每日行程、备注、封面）
  - `pages/plan/detail`：倒计时、预算进度、清单勾选、每日行程、编辑 / 删除、「旅行结束，写记录」转记录
- **记录** `pages/record/index`：搜索、年份筛选、标签 / 收藏筛选、卡片 / 时间轴两种视图、悬浮新建
  - `pages/record/edit`：新建 / 编辑记录（目的地、日期、封面、照片与视频、游记、评分、花费、标签、收藏、同行人）；支持 `?fromPlan=<id>` 把规划整理成记录
  - `pages/record/detail`：封面、评分、花费明细、游记、照片视频预览、收藏、编辑 / 分享 / 删除

## 开发

```bash
yarn install
yarn dev:weapp      # 用微信开发者工具打开项目根目录即可预览（产物在 dist/）
```

云开发环境 ID 配置在 `src/config.ts`。

云数据库使用 `trips`、`users` 两个集合，权限保持默认「仅创建者可读写」；首次读写时若集合不存在会自动补建。图片 / 视频 / 头像走云存储（`trips/cover`、`trips/media`、`user/avatar`），数据库只存 fileID。

## 目录

```
config/                 Taro 构建配置（designWidth 375，1px = 2rpx）
src/
  app.ts / app.config.ts / app.less
  config.ts             云开发环境 ID
  services/             cloud / trip / user / media / types
  utils/                sync、日期、格式、省市区、统计、清单模板、标签
  components/           Cover、Empty、Fab、Rating、CoverPicker、MediaUploader、
                        DestinationPicker、TagPicker、BudgetEditor、
                        ChecklistEditor、ItineraryEditor
  styles/               variables（aqua 主题色阶）、mixins、detail
  pages/                home / plan / record
  assets/               小程序 tabBar 图标、足迹地图占位图
```

## 设计

- 主题色：aqua `#00FFFF` 做点缀 / 图标 / 主按钮底色，主按钮文字深青 `#003B3B`，链接与强调文字 `#007575`，浅青底 `#E6FFFF`，页面底色 `#F2FDFD`，tab 页顶部为 aqua 渐变
- 规划结束后在记录里继续补充，原规划归档为记录（`type: 'visited'`），不再出现在规划列表
- 足迹地图、标签聚合页等规划为下一阶段（P1）内容
>>>>>>> f18a27a (refactor(weapp): 迁移至 Taro 4 + React + TypeScript 并重构旅行记录小程序)
