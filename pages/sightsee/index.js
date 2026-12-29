// pages/sightsee/sightsee.js
Page({
  /**
   * 页面的初始数据
   */
  data: {
    selectedFilter: 'all',
    plans: [
      {
        id: 1,
        title: '厦门之旅',
        date: '2024.06',
        budget: '3000',
        image:
          'https://img.pconline.com.cn/images/upload/upc/tx/photoblog/1310/10/c31/27303940_27303940_1381418583031_mthumb.jpg',
        tags: ['海滨', '文艺', '美食'],
      },
      {
        id: 2,
        title: '神农架探险',
        date: '2024.08',
        budget: '4500',
        image:
          'https://www.wuhanews.cn/wp-content/uploads/2021/05/ad193496accf4f0fa76f3b0b2c43b089.jpg',
        tags: ['原始森林', '冒险', '自然'],
      },
      {
        id: 3,
        title: '贵州黔东南',
        date: '2024.09',
        budget: '3500',
        image:
          'https://img3.baa.bitautotech.com/img/V2img3.baa.bitautotech.com/dzusergroupFiles/2021/08/07/8edf1519ce5c4253a2da5d9921d71644_800_0_max_jpg_92.jpg',
        tags: ['苗寨', '璯净山', '民俗'],
      },
      {
        id: 4,
        title: '西藏圣地之旅',
        date: '2024.10',
        budget: '8000',
        image:
          'https://img0.baidu.com/it/u=2844251538,4177623166&fm=253&fmt=auto&app=138&f=JPEG?w=663&h=500',
        tags: ['高原', '寺庙', '星空'],
      },
    ],
    tips: [
      {
        id: 1,
        icon: '💊',
        title: '出行药品',
        description: '常备感冒药、消炎药、止泻药等常用药品',
      },
      {
        id: 2,
        icon: '📷',
        title: '摄影器材',
        description: '相机、充电宝、内存卡，记录美好瞬间',
      },
      {
        id: 3,
        icon: '🌞',
        title: '防晒用品',
        description: '防晒霜、阳伞、帽子，避免晒伤',
      },
      {
        id: 4,
        icon: '💳',
        title: '财务安全',
        description: '带好身份证、银行卡，少带现金',
      },
    ],
    routes: [
      {
        id: 1,
        title: '云南环线七日游',
        description: '昆明-大理-丽江-香格里拉经典路线',
        days: 7,
        spots: 12,
        budget: '5000',
        image:
          'https://img0.baidu.com/it/u=2844251538,4177623166&fm=253&fmt=auto&app=138&f=JPEG?w=663&h=500',
      },
      {
        id: 2,
        title: '川藏线十日深度游',
        description: '成都-稻城亚丁-理塘-拉萨极致体验',
        days: 10,
        spots: 15,
        budget: '8000',
        image:
          'https://img2.baidu.com/it/u=3406942807,1282342701&fm=253&fmt=auto&app=120&f=JPEG?w=1067&h=800',
      },
    ],
    checklist: [
      { id: 1, text: '身份证、护照等证件', checked: true },
      { id: 2, text: '预订酒店和机票', checked: true },
      { id: 3, text: '准备行李箱和背包', checked: false },
      { id: 4, text: '准备常用药品', checked: false },
      { id: 5, text: '下载离线地图', checked: false },
      { id: 6, text: '通知家人行程', checked: false },
    ],
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {},

  // 选择筛选
  selectFilter(e) {
    const filter = e.currentTarget.dataset.filter
    this.setData({
      selectedFilter: filter,
    })
  },

  // 查看规划详情
  viewPlan(e) {
    const id = e.currentTarget.dataset.id
    wx.showToast({
      title: '查看规划 ' + id,
      icon: 'none',
    })
  },

  // 切换清单项
  toggleCheck(e) {
    const id = e.currentTarget.dataset.id
    const checklist = this.data.checklist.map((item) => {
      if (item.id === id) {
        return { ...item, checked: !item.checked }
      }
      return item
    })
    this.setData({
      checklist: checklist,
    })
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {},

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {},

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {},

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {},

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {},

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {},

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {},
})
