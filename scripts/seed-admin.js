const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const User = require('../models/user.model');
const SPEC = {_id:'000000000000000000000003', username:'demo_admin', email:'admin@vinylmarket.example'};
async function main() {
    if (!process.argv.includes('--demo')) throw Error('Explicit --demo required; local demonstration only.');
    if (!process.env.MONGO_URL) throw Error('MONGO_URL is required');
    try {
        await mongoose.connect(process.env.MONGO_URL);
        await User.init();
        const existing = await User.findById(SPEC._id);
        if(existing) {
            if(existing.email!==SPEC.email || existing.role!=='admin') throw Error('Demo administrator ID collision; no account changed');
            console.log('Demo admin already exists; password preserved.');
            return;
        }
        if(await User.exists({$or:[{email:SPEC.email},{username:SPEC.username}]})) throw Error('Demo account collision; no account changed');
        const password = crypto.randomBytes(24).toString('base64url')+'!aA1';
        await User.create({...SPEC,role:'admin',passwordHash:await bcrypt.hash(password,12)});
        console.log('Local demo administrator created. Save this password privately; it is displayed once.');
        console.log('Email: '+SPEC.email+'\nPassword: '+password);
    } finally { await mongoose.disconnect(); }
}
main().catch(error=>{console.error('Admin seed failed:',error.message);process.exitCode=1;});
