export default defineAppConfig({
  pages: [
    'pages/home/index',
    'pages/plan/index',
    'pages/record/index',
    'pages/food/index',
    'pages/plan/edit',
    'pages/plan/detail',
    'pages/record/edit',
    'pages/record/detail',
    'pages/food/edit',
    'pages/food/detail',
    'pages/poster/index',
    'pages/footprint/index',
    'pages/destination/index',
    'pages/ledger/index',
    'pages/ledger/edit',
    'pages/checkin/index',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#F2FDFD',
    navigationBarTitleText: '旅行记录',
    navigationBarTextStyle: 'black',
    backgroundColor: '#F2FDFD',
  },
  permission: {
    'scope.userLocation': {
      desc: '用于地图选点、目的地打卡和行程地点展示',
    },
  },
  // 目前只用到地图选点；未调用 getLocation，避免多声明「位置信息」类型
  requiredPrivateInfos: ['chooseLocation'],
  tabBar: {
    color: '#93ADAD',
    selectedColor: '#007575',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/home/index',
        text: '首页',
        iconPath: 'assets/tabbar/home.png',
        selectedIconPath: 'assets/tabbar/home-select.png',
      },
      {
        pagePath: 'pages/plan/index',
        text: '规划',
        iconPath: 'assets/tabbar/plan.png',
        selectedIconPath: 'assets/tabbar/plan-select.png',
      },
      {
        pagePath: 'pages/record/index',
        text: '记录',
        iconPath: 'assets/tabbar/record.png',
        selectedIconPath: 'assets/tabbar/record-select.png',
      },
      {
        pagePath: 'pages/food/index',
        text: '美食',
        iconPath: 'assets/tabbar/food.png',
        selectedIconPath: 'assets/tabbar/food-select.png',
      },
    ],
  },
  lazyCodeLoading: 'requiredComponents',
})
