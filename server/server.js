import express from 'express'
import 'dotenv/config'
import cors from 'cors'
import connectDB from './configs/db.js'
import userRouter from './routes/userRoutes.js'
import chatRouter from './routes/chatRoutes.js'
import messageRouter from './routes/messageRoutes.js'

const app = express()
connectDB()
app.use(cors())
app.use(express.json())

app.get('/',(req, res)=> res.send('Server is Live!'))
app.use('/api/user', userRouter)
app.use('/api/chat', chatRouter)
app.use('/api/message', messageRouter)

app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err)
    }
    const status = err.code === 'LIMIT_FILE_SIZE' ? 400 : err.status || 400
    const message =
        err.code === 'LIMIT_FILE_SIZE'
            ? 'File too large. Max size is 20 MB.'
            : err.message || 'Internal server error'
    return res.status(status).json({ success: false, message })
})

const PORT = process.env.PORT || 3000

if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`)
    })
}

export default app
