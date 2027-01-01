import Chat from "../models/Chat.js"

export const createChat = async (req, res) => {
    try {
        const userId = req.user._id
        const chatData={
            userId,
            messages: [],
            name: "New Chat",
            userName: req.user.name
        }
        await Chat.create(chatData)
        res.json({success: true, message: "Chat created"})
    } catch (error) {
        res.json({ success: false, message: error.message })
    }
}

export const getChats = async (req, res) => {
    try {
        const userId = req.user._id
        const chats = await Chat.find({userId})
            .select("-messages.extractedText")
            .sort({ updatedAt: -1 })
        res.json({success: true, chats})
    } catch (error) {
        res.json({ success: false, message: error.message })
    }
}

export const deleteChat = async (req, res) => {
    try {
        const userId = req.user._id
        const {chatId}=req.body

        await Chat.deleteOne({_id: chatId, userId})
        res.json({success: true, message: "Chat Deleted"})
    } catch (error) {
        res.json({ success: false, message: error.message })
    }
}

export const clearAllChats = async (req, res) => {
    try {
        const userId = req.user._id;
        await Chat.deleteMany({ userId });
        res.json({ success: true, message: "All chats cleared successfully" });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}

export const renameChat = async (req, res) => {
    try {
        const userId = req.user._id;
        const { chatId, name } = req.body;

        if (!chatId) {
            return res.json({ success: false, message: "Chat ID is required" });
        }

        const trimmedName = typeof name === "string" ? name.trim().slice(0, 60) : "";
        if (!trimmedName) {
            return res.json({ success: false, message: "Chat name cannot be empty" });
        }

        const chat = await Chat.findOneAndUpdate(
            { _id: chatId, userId },
            { name: trimmedName },
            { returnDocument: "after" }
        ).select("-messages.extractedText");

        if (!chat) {
            return res.json({ success: false, message: "Chat not found" });
        }

        res.json({ success: true, message: "Chat renamed", chat });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}


