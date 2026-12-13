const { cloud } = require('../../utils/cloud')
const { store, ownerName } = require('../../utils/store')
const { analyzePosture } = require('../../utils/ai')

Page({
    data: {
        photoTypes: ['正面', '侧面', '背面', '手臂', '背部'],
        photoType: '正面',
        photoPath: '',
        analyzing: false,
        result: null,
        history: [],
    },

    async onShow() {
        const res = await getApp().ensureSession()
        if (!res || !res.data) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            setTimeout(() => wx.navigateBack(), 500)
            return
        }
        await this.loadHistory()
    },

    onPhotoType(e) { this.setData({ photoType: e.currentTarget.dataset.v }) },

    choosePhoto() {
        wx.chooseMedia({
            count: 1,
            mediaType: ['image'],
            sourceType: ['album', 'camera'],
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

    // 上传照片到私有存储目录，返回可访问 URL
    async uploadPhoto(filePath, uid) {
        const fs = wx.getFileSystemManager()
        const buffer = fs.readFileSync(filePath)
        const ext = (filePath.match(/\.(jpg|jpeg|png|webp)$/i) || ['', 'jpg'])[1] || 'jpg'
        const path = cloud.storage.userPath(uid, 'photos/' + Date.now() + '.' + ext)
        const result = await cloud.storage.upload(path, buffer, { contentType: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) })
        if (result.error) throw new Error(result.error.message || '上传失败')
        const signed = await cloud.storage.createSignedUrl(path, 3600)
        if (signed.error) return path
        return signed.data && signed.data.url ? signed.data.url : path
    },

    async analyze() {
        if (!this.data.photoPath) {
            wx.showToast({ title: '请先上传照片', icon: 'none' })
            return
        }
        const session = (await getApp().ensureSession()).data
        if (!session) return
        this.setData({ analyzing: true, result: null })
        wx.showLoading({ title: 'AI 正在分析' })
        try {
            const p = await store.getProfile()
            let photoUrl = ''
            let imageDataUrl = ''
            // 读取照片为 base64 供视觉模型分析
            try {
                const fs = wx.getFileSystemManager()
                const b64 = fs.readFileSync(this.data.photoPath, 'base64')
                const ext = (this.data.photoPath.match(/\.(jpg|jpeg|png|webp)$/i) || ['', 'jpg'])[1] || 'jpg'
                imageDataUrl = 'data:image/' + (ext === 'jpg' ? 'jpeg' : ext) + ';base64,' + b64
            } catch (e) { imageDataUrl = '' }
            // 上传留档（失败不影响分析）
            try { photoUrl = await this.uploadPhoto(this.data.photoPath, session.user.id) } catch (e) { photoUrl = '' }
            const result = await analyzePosture(p.data, this.data.photoType + '照片', imageDataUrl)
            const saved = await store.createAnalysis({
                photo_type: this.data.photoType,
                photo_url: photoUrl,
                height: p.data && p.data.height,
                weight: p.data && p.data.weight,
                body_fat: p.data && p.data.body_fat,
                score: result.score,
                result: JSON.stringify(result),
                owner_name: ownerName(session),
            })
            if (saved.error) {
                wx.showToast({ title: '分析完成但保存失败', icon: 'none' })
            }
            this.setData({
                result: {
                    score: result.score || 0,
                    bmi: result.bmi,
                    summary: result.summary || '',
                    posture: Array.isArray(result.posture) ? result.posture : [],
                    advice: Array.isArray(result.advice) ? result.advice : [],
                    caution: result.caution || '',
                },
            })
            await this.loadHistory()
        } catch (e) {
            wx.showToast({ title: e.message || '分析失败，请重试', icon: 'none' })
        } finally {
            wx.hideLoading()
            this.setData({ analyzing: false })
        }
    },

    async loadHistory() {
        const res = await store.listAnalyses(20)
        const history = (res.data || []).map((a) => Object.assign({}, a, {
            timeText: a.created_at ? new Date(a.created_at).toLocaleDateString() : '',
        }))
        this.setData({ history })
    },

    goPlan() { wx.navigateTo({ url: '/pages/plan-generate/plan-generate' }) },
})
