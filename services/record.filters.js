const { HttpError } = require('../middlewares/errors');

const conditions = ['M', 'NM', 'VG+', 'VG', 'G'];

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readString(value, field) {
    if (typeof value !== 'string' || !value.trim()) {
        throw new HttpError(400, `Invalid ${field}`);
    }

    return value.trim();
}

function readPrice(value, field) {
    const text = readString(value, field);
    const number = Number(text);

    if (!/^\d+(\.\d{1,2})?$/.test(text) ||
        !Number.isFinite(number)) {
        throw new HttpError(400, `Invalid ${field}`);
    }

    return number;
}

function readInteger(value, field, min, max) {
    const text = readString(value, field);
    const number = Number(text);

    if (!/^\d+$/.test(text) ||
        !Number.isInteger(number) ||
        number < min || number > max) {
        throw new HttpError(400, `Invalid ${field}`);
    }

    return number;
}

function buildFilters(filters = {}) {
    const query = { isHidden: false };

    if (filters.genre !== undefined) {
        const genre = readString(filters.genre, 'genre');
        query.genre = new RegExp(`^${escapeRegex(genre)}$`, 'i');
    }

    if (filters.search !== undefined &&
        filters.fullText !== undefined) {
        throw new HttpError(
            400,
            'Use either search or fullText'
        );
    }

    if (filters.search !== undefined) {
        const search = readString(filters.search, 'search');

        if (search.length > 100) {
            throw new HttpError(400, 'Search is too long');
        }

        const regex = new RegExp(escapeRegex(search), 'i');

        query.$or = [
            { title: regex },
            { artist: regex }
        ];
    }

    if (filters.fullText !== undefined) {
        const search = readString(
            filters.fullText,
            'fullText'
        );

        if (search.length > 100) {
            throw new HttpError(400, 'Search is too long');
        }

        query.$text = { $search: search };
    }

    if (filters.condition !== undefined) {
        if (!conditions.includes(filters.condition)) {
            throw new HttpError(400, 'Invalid condition');
        }

        query.condition = filters.condition;
    }

    if (filters.status !== undefined) {
        if (!['for_sale', 'sold'].includes(filters.status)) {
            throw new HttpError(400, 'Invalid status');
        }

        query.status = filters.status;
    }

    if (filters.year !== undefined) {
        query.year = readInteger(
            filters.year,
            'year',
            1900,
            new Date().getFullYear()
        );
    }

    if (filters.minPrice !== undefined) {
        query.price = {
            ...query.price,
            $gte: readPrice(filters.minPrice, 'minPrice')
        };
    }

    if (filters.maxPrice !== undefined) {
        query.price = {
            ...query.price,
            $lte: readPrice(filters.maxPrice, 'maxPrice')
        };
    }

    if (query.price?.$gte !== undefined &&
        query.price?.$lte !== undefined &&
        query.price.$gte > query.price.$lte) {
        throw new HttpError(400, 'Invalid price range');
    }

    const sorts = {
        newest: { createdAt: -1, _id: -1 },
        oldest: { createdAt: 1, _id: 1 },
        price_asc: { price: 1, _id: 1 },
        price_desc: { price: -1, _id: 1 },
        title_asc: { title: 1, _id: 1 }
    };

    const sortName = filters.sort === undefined
        ? 'newest'
        : readString(filters.sort, 'sort');

    if (!Object.hasOwn(sorts, sortName)) {
        throw new HttpError(400, 'Invalid sort');
    }

    const page = filters.page === undefined
        ? 1
        : readInteger(filters.page, 'page', 1, 10000);

    const limit = filters.limit === undefined
        ? 20
        : readInteger(filters.limit, 'limit', 1, 100);

    return {
        query,
        sort: sorts[sortName],
        page,
        limit,
        skip: (page - 1) * limit
    };
}

module.exports = buildFilters;
