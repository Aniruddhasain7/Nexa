import mongoose from 'mongoose'

let connectionPromise = null
let listenersAttached = false

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return
    }

    if (connectionPromise) {
        return connectionPromise
    }

    const uri = process.env.MONGODB_URI
    if (!uri) {
        const err = new Error('MONGODB_URI environment variable is not defined.')
        console.error('MongoDB connection error:', err.message)
        throw err
    }

    if (!listenersAttached) {
        mongoose.connection.on('connected', () => {
            console.log('Database connected successfully')
        })

        mongoose.connection.on('error', (err) => {
            console.error('MongoDB connection error:', err.message)
        })
        listenersAttached = true
    }

    connectionPromise = mongoose
        .connect(uri, {
            dbName: 'Nexa'
        })
        .then(() => {
            console.log('Ready to use Nexa database')
        })
        .catch((error) => {
            connectionPromise = null
            console.error('Failed to connect to MongoDB:', error.message)
            throw error
        })

    return connectionPromise
}

export default connectDB