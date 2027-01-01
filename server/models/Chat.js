import mongoose from "mongoose"

const ChatSchema=new mongoose.Schema({
    userId : {type: String, ref: 'User', required: true},
    userName : {type: String, required: true},
    name : {type: String, required: true},
    messages: [
        {
            isImage: { type: Boolean, required: true },
            role: { type: String, required: true },
            content: { type: String, required: true },
            timestamp: { type: Number, required: true },
            mediaUrl: { type: String, default: null },
            mediaType: { type: String, default: null },
            extractedText: { type: String, default: null },
        }
    ]
},{timestamps: true})

const Chat=mongoose.model('Chat', ChatSchema)

export default Chat