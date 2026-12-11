const records = [
    {
        id: 1,
        title: 'Thriller',
        artist: 'Michael Jackson',
        genre: 'Pop',
        year: 1982,
        condition: 'VG+',
        price: 30,
        status: 'for_sale'
    },
    {
        id: 2,
        title: 'Kind of Blue',
        artist: 'Miles Davis',
        genre: 'Jazz',
        year: 1959,
        condition: 'NM',
        price: 45,
        status: 'for_sale'
    }
];

let nextId = 3;

function findAll() {
    return records;
}

function findById(id) {
    return records.find(r => r.id === Number(id));
}

function create(data) {
    const record = {
        ...data,
        id: nextId++,
        status: 'for_sale'
    };

    records.push(record);
    return record;
}

function update(id, data) {
    const record = findById(id);

    if (!record) return null;

    Object.assign(record, data);
    return record;
}

function remove(id) {
    const index = records.findIndex(r => r.id === Number(id));

    if (index === -1) return false;

    records.splice(index, 1);
    return true;
}

module.exports = { findAll, findById, create, update, remove };
