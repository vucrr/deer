// pages/record/index.js
Page({
  data: {
    activeTab: 0,
    showModal: false,
    newRecord: {
      title: '',
      description: '',
      type: 'completed',
    },
    records: [
      {
        id: 1,
        title: '云南大理洱海之旅',
        date: '2024.03.15',
        description: '在大理古城漫步，骑行环洱海，感受风花雪月的浪漫...',
        coverImage:
          'https://img0.baidu.com/it/u=2844251538,4177623166&fm=253&fmt=auto&app=138&f=JPEG?w=663&h=500',
        type: 'completed',
        tags: ['古城', '洱海', '骑行'],
        imageCount: 18,
        videoCount: 3,
        wordCount: 1258,
      },
      {
        id: 2,
        title: '四川成都美食之旅',
        date: '2024.02.20',
        description: '探寻成都的大街小巷，品尝最地道的川菜和小吃...',
        coverImage:
          'https://img2.baidu.com/it/u=3406942807,1282342701&fm=253&fmt=auto&app=120&f=JPEG?w=1067&h=800',
        type: 'completed',
        tags: ['美食', '火锅', '熊猫'],
        imageCount: 25,
        videoCount: 5,
        wordCount: 2100,
      },
      {
        id: 3,
        title: '厦门鼓浪屿计划',
        date: '2024.06.01',
        description: '计划在夏天去厦门，漫步鼓浪屿，欣赏海景，品尝海鲜...',
        coverImage:
          'https://img0.baidu.com/it/u=2630904072,765144676&fm=253&fmt=auto&app=138&f=JPEG?w=667&h=500',
        type: 'planned',
        tags: ['海边', '小岛', '文艺'],
        imageCount: 0,
        videoCount: 0,
        wordCount: 500,
      },
      {
        id: 4,
        title: '神农架探险计划',
        date: '2024.07.15',
        description: '探索神农架的原始森林，寻找传说中的野人足迹...',
        coverImage:
          'https://www.wuhanews.cn/wp-content/uploads/2021/05/ad193496accf4f0fa76f3b0b2c43b089.jpg',
        type: 'planned',
        tags: ['探险', '森林', '自然'],
        imageCount: 0,
        videoCount: 0,
        wordCount: 350,
      },
    ],
  },

  onLoad(options) {
    // 页面加载
  },

  onShow() {
    console.log('record page loaded')
  },

  // 切换标签
  switchTab(e) {
    const tab = parseInt(e.currentTarget.dataset.tab)
    console.log('tab :>> ', tab)
    this.setData({
      activeTab: tab,
    })
    // 这里可以根据tab筛选记录
  },

  // 添加记录
  addRecord() {
    this.setData({
      showModal: true,
      newRecord: {
        title: '',
        description: '',
        type: 'completed',
      },
    })
  },

  // 关闭弹窗
  closeModal() {
    this.setData({
      showModal: false,
    })
  },

  // 标题输入
  onTitleInput(e) {
    this.setData({
      'newRecord.title': e.detail.value,
    })
  },

  // 描述输入
  onDescInput(e) {
    this.setData({
      'newRecord.description': e.detail.value,
    })
  },

  // 选择类型
  selectType(e) {
    const type = e.currentTarget.dataset.type
    this.setData({
      'newRecord.type': type,
    })
  },

  // 选择图片
  chooseImage() {
    wx.chooseImage({
      count: 9,
      sizeType: ['original', 'compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        console.log('选择的图片：', res.tempFilePaths)
        wx.showToast({
          title: '图片已选择',
          icon: 'success',
        })
      },
    })
  },

  // 选择视频
  chooseVideo() {
    wx.chooseVideo({
      sourceType: ['album', 'camera'],
      maxDuration: 60,
      camera: 'back',
      success: (res) => {
        console.log('选择的视频：', res.tempFilePath)
        wx.showToast({
          title: '视频已选择',
          icon: 'success',
        })
      },
    })
  },

  // 保存记录
  saveRecord() {
    if (!this.data.newRecord.title) {
      wx.showToast({
        title: '请输入标题',
        icon: 'none',
      })
      return
    }

    // 这里应该调用API保存数据
    wx.showToast({
      title: '保存成功',
      icon: 'success',
    })

    this.setData({
      showModal: false,
    })
  },

  // 查看记录详情
  viewRecord(e) {
    const id = e.currentTarget.dataset.id
    console.log('查看记录：', id)
    // 跳转到详情页
  },

  onShareAppMessage() {
    return {
      title: '旅行记录',
      path: 'pages/record/index',
    }
  },
})
