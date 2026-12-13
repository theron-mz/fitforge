const { cloud } = require('../../utils/cloud')
const { store, ownerName } = require('../../utils/store')

Page({
    data: {
        posts: [],
        loading: true,
        todayCount: 0,
    },

    async onShow() {
        await this.loadPosts()
        await this.loadTodayCount()
    },

    async loadPosts() {
        this.setData({ loading: true })
        const res = await store.listPosts(40)
        const posts = (res.data || []).map((p) => {
            const tagList = p.tags ? String(p.tags).split(/[,，\s]+/).filter(Boolean) : []
            return Object.assign({}, p, {
                timeText: this.timeAgo(p.created_at),
                tagList: tagList,
                avatarChar: p.owner_name ? String(p.owner_name).charAt(0) : '铁',
                liked: false,
            })
        })
        this.setData({ posts, loading: false })
        // 并发查询当前用户点赞状态
        for (let i = 0; i < posts.length; i++) {
            this.checkLike(posts[i].id, i)
        }
    },

    async checkLike(id, index) {
        const res = await store.hasLiked('post', id)
        if (res.data) {
            this.setData({ ['posts[' + index + '].liked']: true })
        }
    },

    async loadTodayCount() {
        const res = await store.listCheckins(100)
        const today = new Date().toISOString().slice(0, 10)
        const count = (res.data || []).filter((c) => c.checkin_date === today).length
        this.setData({ todayCount: count })
    },

    timeAgo(dateStr) {
        if (!dateStr) return ''
        const diff = Date.now() - new Date(dateStr).getTime()
        const h = Math.floor(diff / 3600000)
        if (h < 1) return '刚刚'
        if (h < 24) return h + ' 小时前'
        const d = Math.floor(h / 24)
        if (d < 30) return d + ' 天前'
        return new Date(dateStr).toLocaleDateString()
    },

    async toggleLike(e) {
        const id = e.currentTarget.dataset.id
        const index = e.currentTarget.dataset.index
        const session = (await getApp().ensureSession()).data
        if (!session) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            return
        }
        const post = this.data.posts[index]
        if (post.liked) {
            await store.removeLike('post', id)
            const next = Math.max(0, (post.like_count || 1) - 1)
            // 直接以本地计数回写，避免基数被重复累加
            await cloud.database.from('posts').update({ like_count: next }).eq('id', id)
            this.setData({ ['posts[' + index + '].liked']: false, ['posts[' + index + '].like_count']: next })
        } else {
            await store.addLike('post', id)
            await store.bumpLike('posts', id)
            this.setData({ ['posts[' + index + '].liked']: true, ['posts[' + index + '].like_count']: (post.like_count || 0) + 1 })
        }
    },

    async doQuickCheckin() {
        const session = (await getApp().ensureSession()).data
        if (!session) {
            wx.showToast({ title: '请先登录后打卡', icon: 'none' })
            return
        }
        wx.showModal({
            title: '今日打卡',
            content: '确认完成今日训练并打卡？',
            confirmColor: '#D6FF3F',
            success: async (r) => {
                if (!r.confirm) return
                const res = await store.createCheckin({
                    owner_name: ownerName(session),
                    content: '完成今日训练',
                })
                if (res.error) {
                    wx.showToast({ title: '打卡失败', icon: 'none' })
                    return
                }
                wx.showToast({ title: '打卡成功', icon: 'success' })
                this.loadTodayCount()
            },
        })
    },

    async goPublish() {
        const res = await getApp().ensureSession()
        if (!res || !res.data) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            wx.navigateTo({ url: '/pages/login/login' })
            return
        }
        wx.navigateTo({ url: '/pages/post-detail/post-detail?mode=create' })
    },
    goCheckin() { wx.navigateTo({ url: '/pages/post-detail/post-detail?mode=checkin' }) },
    goDetail(e) { wx.navigateTo({ url: '/pages/post-detail/post-detail?id=' + e.currentTarget.dataset.id }) },
    sharePost(e) {
        const p = this.data.posts[e.currentTarget.dataset.index]
        wx.setClipboardData({
            data: (p.content || '').slice(0, 100) + ' —— 来自铁馆社区',
            success() { wx.showToast({ title: '内容已复制', icon: 'none' }) },
        })
    },
})
