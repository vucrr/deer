export default defineAppConfig({
  pages: [
    'pages/home/index',
    'pages/plan/index',
    'pages/record/index',
    'pages/plan/edit',
    'pages/plan/detail',
    'pages/record/edit',
    'pages/record/detail',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#F2FDFD',
    navigationBarTitleText: '旅行记录',
    navigationBarTextStyle: 'black',
    backgroundColor: '#F2FDFD',
  },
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
    ],
  },
  lazyCodeLoading: 'requiredComponents',
})
