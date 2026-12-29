// index.js
Page({
  data: {
    // 用户信息
    userInfo: {
      avatarUrl:
        'https://img2.baidu.com/it/u=1530029760,1986823555&fm=253&fmt=auto&app=138&f=JPEG?w=500&h=500',
      isAuthorized: false, // 是否已完成设置
    },
    recentTravels: [
      {
        id: 1,
        title: '云南大理',
        date: '2024.03.15',
        image:
          'https://img0.baidu.com/it/u=2844251538,4177623166&fm=253&fmt=auto&app=138&f=JPEG?w=663&h=500',
        status: '已完成',
      },
      {
        id: 2,
        title: '四川成都',
        date: '2024.02.20',
        image:
          'https://img2.baidu.com/it/u=3406942807,1282342701&fm=253&fmt=auto&app=120&f=JPEG?w=1067&h=800',
        status: '已完成',
      },
      {
        id: 3,
        title: '杭州西湖',
        date: '2024.01.10',
        image:
          'https://open-static.muji.com.cn/test/crm/resource/banner/202301/1675066823734.jpg',
        status: '已完成',
      },
    ],
    futurePlans: [
      {
        id: 1,
        title: '厦门之旅',
        description: '鼓浪屿、厦门大学、海滨风光',
        icon: 'https://img.pconline.com.cn/images/upload/upc/tx/photoblog/1310/10/c31/27303940_27303940_1381418583031_mthumb.jpg',
      },
      {
        id: 2,
        title: '神农架探险',
        description: '原始森林、野生动物、自然奇观',
        icon: 'https://www.wuhanews.cn/wp-content/uploads/2021/05/ad193496accf4f0fa76f3b0b2c43b089.jpg',
      },
      {
        id: 3,
        title: '贵州黔东南',
        description: '梵净山、千户苗寨、黄果树瀑布',
        icon: 'https://img3.baa.bitautotech.com/img/V2img3.baa.bitautotech.com/dzusergroupFiles/2021/08/07/8edf1519ce5c4253a2da5d9921d71644_800_0_max_jpg_92.jpg',
      },
    ],
  },

  onLoad() {
    this.loadUserInfo()
  },

  onShow() {
    // 每次显示页面时重新加载用户信息
    this.loadUserInfo()
  },

  // 加载用户信息
  loadUserInfo() {
    const storedUserInfo = wx.getStorageSync('userInfo')

    if (storedUserInfo && storedUserInfo.isAuthorized) {
      // 如果本地有用户信息，直接使用
      this.setData({
        userInfo: storedUserInfo,
      })
    }
  },

  // 选择头像（点击按钮后触发）
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail
    console.log('选择头像', avatarUrl)

    const userInfo = {
      avatarUrl: avatarUrl,
      isAuthorized: true,
    }

    // 直接保存并完成授权
    this.setData({
      userInfo: userInfo,
    })

    wx.setStorageSync('userInfo', userInfo)

    wx.showToast({
      title: '设置成功',
      icon: 'success',
    })
  },

  onShareAppMessage() {
    const promise = new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          title: '旅行记录',
        })
      }, 2000)
    })
    return {
      title: '旅行记录',
      path: 'pages/home/index',
    }
  },

  onShareTimeline() {
    return {
      title: '旅行记录',
    }
  },
})
