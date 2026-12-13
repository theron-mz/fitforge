const { cloud } = require('../../utils/cloud')
const { store, ownerName } = require('../../utils/store')

Page({
    data: {
        mode: 'detail',
        types: ['分享', '打卡', '提问'],
        form: { post_type: '分享', content: '', tags: '' },
        photoPath: '',
        post: null,
        loading: true,
    },

    async onLoad(options) {
        const mode = options.mode || 'detail'
        this.setData({ mode })
        const res = await getApp().ensureSession()
        if ((mode === 'create' || mode === 'checkin') && (!res || !res.data)) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            setTimeout(() => wx.navigateBack(), 500)
            return
        }
        if (mode === 'detail' && options.id) await this.loadPost(options.id)
        else this.setData({ loading: false })
    },

    async loadPost(id) {
        const res = await store.listPosts(50)
        const found = (res.data || []).find((p) => String(p.id) === String(id))
        if (found) {
            const likedRes = await store.hasLiked('post', found.id)
            this.setData({
                post: Object.assign({}, found, {
                    timeText: found.created_at ? new Date(found.created_at).toLocaleDateString() : '',
                    tagList: found.tags ? String(found.tags).split(/[,，\s]+/).filter(Boolean) : [],
                    avatarChar: found.owner_name ? String(found.owner_name).charAt(0) : '铁',
                    liked: likedRes.data || false,
                }),
                loading: false,
            })
        } else {
            this.setData({ post: null, loading: false })
        }
    },

    onInput(e) { this.setData({ ['form.' + e.currentTarget.dataset.k]: e.detail.value }) },
    onChip(e) {
        const { k, v } = e.currentTarget.dataset
        this.setData({ ['form.' + k]: v })
    },

    choosePhoto() {
        wx.chooseMedia({
            count: 1, mediaType: ['image'], sourceType: ['album', 'camera'],
            success: (res) => {
                const file = res.tempFiles[0]
                if (file.size && file.size > 10 * 1024 * 1024) {
                    wx.showToast({ title: '图片不能超过 10MB', icon: 'none' })
                    return
                }
                this.setData({ photoPath: file.tempFilePath })
            },
        })
    },

    async uploadPhoto(filePath, uid) {
        const fs = wx.getFileSystemManager()
        const buffer = fs.readFileSync(filePath)
        const ext = (filePath.match(/\.(jpg|jpeg|png|webp)$/i) || ['', 'jpg'])[1] || 'jpg'
        const path = cloud.storage.sharedPath(uid, 'posts/' + Date.now() + '.' + ext)
        const result = await cloud.storage.upload(path, buffer, { contentType: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) })
        if (result.error) throw new Error(result.error.message || '上传失败')
        const signed = await cloud.storage.createSignedUrl(path, 3600)
        return signed.error ? '' : (signed.data && signed.data.url ? signed.data.url : '')
    },

    async publish() {
        const f = this.data.form
        if (!f.content.trim()) {
            wx.showToast({ title: this.data.mode === 'checkin' ? '请填写训练记录' : '请填写内容', icon: 'none' })
            return
        }
        const session = (await getApp().ensureSession()).data
        if (!session) return
        wx.showLoading({ title: '发布中' })
        try {
            let imageUrl = ''
            if (this.data.photoPath) {
                try { imageUrl = await this.uploadPhoto(this.data.photoPath, session.user.id) } catch (e) { imageUrl = '' }
            }
            const res = await store.createPost({
                owner_name: ownerName(session),
                post_type: this.data.mode === 'checkin' ? '打卡' : f.post_type,
                content: f.content,
                tags: f.tags,
                image_url: imageUrl,
            })
            wx.hideLoading()
            if (res.error) {
                wx.showToast({ title: '发布失败', icon: 'none' })
                return
            }
            // 打卡模式同步写入打卡记录
            if (this.data.mode === 'checkin') {
                await store.createCheckin({ owner_name: ownerName(session), content: f.content })
            }
            wx.showToast({ title: this.data.mode === 'checkin' ? '打卡成功' : '发布成功', icon: 'success' })
            setTimeout(() => wx.navigateBack(), 600)
        } catch (e) {
            wx.hideLoading()
            wx.showToast({ title: e.message || '发布失败', icon: 'none' })
        }
    },

    async toggleLike() {
        const post = this.data.post
        if (!post) return
        const session = (await getApp().ensureSession()).data
        if (!session) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            return
        }
        if (post.liked) {
            await store.removeLike('post', post.id)
            const next = Math.max(0, (post.like_count || 1) - 1)
            await cloud.database.from('posts').update({ like_count: next }).eq('id', post.id)
            this.setData({ 'post.liked': false, 'post.like_count': next })
        } else {
            await store.addLike('post', post.id)
            await store.bumpLike('posts', post.id)
            this.setData({ 'post.liked': true, 'post.like_count': (post.like_count || 0) + 1 })
        }
    },
})
