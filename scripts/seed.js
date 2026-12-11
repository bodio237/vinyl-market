const mongoose = require('mongoose');
const connectDB = require('../config/database');
const Record = require('../models/Record');

async function seed() {
    try {
        await connectDB();

        const seller = '000000000000000000000001';

        const records = [
            {
                _id: '000000000000000000000101',
                title: 'Thriller',
                artist: 'Michael Jackson',
                genre: 'Pop',
                year: 1982,
                condition: 'VG+',
                price: 30,
                seller
            },
            {
                _id: '000000000000000000000102',
                title: 'Kind of Blue',
                artist: 'Miles Davis',
                genre: 'Jazz',
                year: 1959,
                condition: 'NM',
                price: 45,
                seller
            },
            {
                _id: '000000000000000000000103',
                title: 'Abbey Road',
                artist: 'The Beatles',
                genre: 'Rock',
                year: 1969,
                condition: 'NM',
                price: 40,
                seller
            }
        ];

        for (const record of records) {
            if (!(await Record.exists({ _id: record._id }))) {
                await Record.create(record);
            }
        }

        console.log('Seed completed');
        console.log('Total records:', await Record.countDocuments());
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

seed();
