/* Shared paging helper: ?limit=&offset=&order=asc|desc */
function paging(query) {
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 5000, 1), 10000);
    const offset = Math.max(parseInt(query.offset, 10) || 0, 0);
    const dir = String(query.order).toLowerCase() === "desc" ? -1 : 1;
    return { limit, offset, dir, sort: { createdAt: dir, _id: dir } };
}

/* Case-insensitive "contains" match; special characters are matched literally */
function contains(term) {
    return { $regex: String(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
}

/* Run a filtered, sorted, paged list query and count the total */
async function runList(collection, filter, query) {
    const { limit, offset, sort } = paging(query);

    const [total, rows] = await Promise.all([
        collection.countDocuments(filter),
        collection.find(filter).sort(sort).skip(offset).limit(limit).toArray()
    ]);

    return { total, rows };
}

module.exports = { paging, contains, runList };
