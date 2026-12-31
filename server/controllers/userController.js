import User from "../models/User.js";
import jwt from 'jsonwebtoken'
import bcrypt from "bcryptjs";
import Chat from "../models/Chat.js";

const sanitizeUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
})

const generateToken=(id)=>{
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not configured.')
    }
    return jwt.sign({id}, process.env.JWT_SECRET, {
        expiresIn: '30d'
    })
}

export const googleAuth = async (req, res) => {
    const { name, email, googleId } = req.body;
    try {
        const normalizedEmail = email?.trim().toLowerCase();
        if (!normalizedEmail || !googleId) {
            return res.json({ success: false, message: "Invalid Google account data" });
        }
        let user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            if (!process.env.JWT_SECRET) {
                throw new Error('JWT_SECRET environment variable is not configured.')
            }
            user = await User.create({ 
                name: name?.trim() || normalizedEmail.split('@')[0], 
                email: normalizedEmail, 
                password: googleId + process.env.JWT_SECRET 
            });
        }
        
        const token = generateToken(user._id);
        res.json({ success: true, token, user: sanitizeUser(user) });
    } catch (error) {
        return res.json({ success: false, message: error.message });
    }
}

export const registerUser=async (req, res)=>{
    const { name, email, password }=req.body;

    try {
        const normalizedEmail = email?.trim().toLowerCase();
        if (!name?.trim() || !normalizedEmail || !password) {
            return res.json({success: false, message: "Name, email, and password are required"})
        }
        const userExists=await User.findOne({email: normalizedEmail})
        if(userExists){
            return res.json({success: false, message: "User already exists"})
        }
        const user=await User.create({name: name.trim(), email: normalizedEmail, password})
        const token=generateToken(user._id)
        res.json({success: true, token, user: sanitizeUser(user)})
    } catch (error) {
        return res.json({success: false, message: error.message})
    }
}

export const loginUser=async (req, res)=>{
    const { email, password }=req.body
    try {
        const normalizedEmail = email?.trim().toLowerCase();
        if (!normalizedEmail || !password) {
            return res.json({success: false, message: "Email and password are required"})
        }
        const user=await User.findOne({email: normalizedEmail})
        if(user) {
            const isMatch=await bcrypt.compare(password, user.password)
            if(isMatch){
                const token=generateToken(user._id)
                return res.json({success: true, token, user: sanitizeUser(user)})
            }
        }
        return res.json({success: false, message: "Invalid email or password"})
    } catch (error) {
        return res.json({success: false, message: error.message})
    }
}

export const getUser = (req, res) => {
    return res.json({ success: true, user: req.user })
}

export const updateUserProfile = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name || !name.trim()) {
            return res.json({ success: false, message: "Name cannot be empty" });
        }
        const trimmedName = name.trim();
        if (trimmedName.length > 50) {
            return res.json({ success: false, message: "Name cannot exceed 50 characters" });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { name: trimmedName },
            { returnDocument: 'after' }
        ).select("-password");

        await Chat.updateMany({ userId: req.user._id.toString() }, { userName: trimmedName });

        res.json({
            success: true,
            message: "Profile name updated successfully",
            user
        });
    } catch (error) {
        return res.json({ success: false, message: error.message });
    }
}
