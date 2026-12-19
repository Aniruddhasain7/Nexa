import User from "../models/User.js";
import jwt from 'jsonwebtoken'
import bcrypt from "bcryptjs";
import Chat from "../models/Chat.js";

const generateToken=(id)=>{
    return jwt.sign({id}, process.env.JWT_SECRET, {
        expiresIn: '30d'
    })
}

export const googleAuth = async (req, res) => {
    const { name, email, googleId } = req.body;
    try {
        if (!email || !googleId) {
            return res.json({ success: false, message: "Invalid Google account data" });
        }
        let user = await User.findOne({ email });
        if (!user) {
            user = await User.create({ 
                name: name?.trim() || email.split('@')[0], 
                email, 
                password: googleId + (process.env.JWT_SECRET || 'nexa_secret') 
            });
        }
        
        const token = generateToken(user._id);
        res.json({ success: true, token });
    } catch (error) {
        return res.json({ success: false, message: error.message });
    }
}

export const registerUser=async (req, res)=>{
    const { name, email, password }=req.body;

    try {
        if (!name?.trim() || !email?.trim() || !password) {
            return res.json({success: false, message: "Name, email, and password are required"})
        }
        const userExists=await User.findOne({email})
        if(userExists){
            return res.json({success: false, message: "User already exists"})
        }
        const user=await User.create({name: name.trim(), email: email.trim(), password})
        const token=generateToken(user._id)
        res.json({success: true, token})
    } catch (error) {
        return res.json({success: false, message: error.message})
    }
}

export const loginUser=async (req, res)=>{
    const { email, password }=req.body
    try {
        if (!email || !password) {
            return res.json({success: false, message: "Email and password are required"})
        }
        const user=await User.findOne({email})
        if(user) {
            const isMatch=await bcrypt.compare(password, user.password)
            if(isMatch){
                const token=generateToken(user._id)
                return res.json({success: true, token})
            }
        }
        return res.json({success: false, message: "Invalid email or password"})
    } catch (error) {
        return res.json({success: false, message: error.message})
    }
}

export const getUser=async (req, res)=>{
    try {
        const user=req.user;
        return res.json({success: true, user})
    } catch (error) {
        return res.json({success: false, message: error.message})
    }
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
            { new: true }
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
