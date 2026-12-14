const encodeFilterValue = require('./encode-filter-value');

module.exports = (elastic, settings, sitemaps, cb) => {
  const categories = [];
  const opts = {
    body: {
      size: 0,
      aggregations: {
        category: {
          terms: {
            size: 1000,
            field: 'category.name.keyword'
          }
        }
      }
    }
  };

  elastic.search(opts, function (err, data) {
    if (err) return cb(err);

    data.body.aggregations.category.buckets.forEach(el => {
      const loc = `${settings.siteUrl}/search/categories/${encodeFilterValue(el.key)}`;
      categories.push({ loc });
    });

    return cb(null, sitemaps.concat(categories));
  });
};
