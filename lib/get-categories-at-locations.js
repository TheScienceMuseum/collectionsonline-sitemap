const encodeFilterValue = require('./encode-filter-value');

module.exports = (elastic, settings, sitemaps, cb) => {
  const opts = {
    body: {
      size: 0,
      aggregations: {
        display_values: {
          terms: { size: 500, field: 'ondisplay.value.keyword' },
          aggs: {
            categories: { terms: { size: 500, field: 'category.name.keyword' } }
          }
        }
      }
    }
  };

  elastic.search(opts, function (err, data) {
    if (err) return cb(err);
    const buckets = data.body.aggregations.display_values.buckets;
    const entries = [];

    // settings.museums is the definitive allowlist of valid museum names.
    const validMuseums = new Set(settings.museums || []);

    // Collect categories per museum from all relevant buckets (both standalone
    // and combined 'Museum, Gallery' entries) for valid museums only.
    const museumCategories = {};
    validMuseums.forEach(function (name) { museumCategories[name] = new Set(); });

    buckets.forEach(function (bucket) {
      const commaIdx = bucket.key.indexOf(', ');
      const museumName = commaIdx === -1 ? bucket.key : bucket.key.substring(0, commaIdx);
      if (museumCategories[museumName]) {
        bucket.categories.buckets.forEach(function (catBucket) {
          museumCategories[museumName].add(catBucket.key);
        });
      }
    });

    const toUrlPart = encodeFilterValue;

    // Generate category+museum URLs for valid museums
    validMuseums.forEach(function (name) {
      const mSlug = toUrlPart(name);
      museumCategories[name].forEach(function (catKey) {
        entries.push({ loc: `${settings.siteUrl}/search/categories/${toUrlPart(catKey)}/museum/${mSlug}` });
      });
    });

    // Generate category+museum+gallery URLs from combined entries for valid museums only
    buckets.forEach(function (bucket) {
      const commaIdx = bucket.key.indexOf(', ');
      if (commaIdx === -1) return;
      const museumName = bucket.key.substring(0, commaIdx);
      if (!validMuseums.has(museumName)) return;
      const galleryName = bucket.key.substring(commaIdx + 2);
      const mSlug = toUrlPart(museumName);
      const gSlug = toUrlPart(galleryName);
      bucket.categories.buckets.forEach(function (catBucket) {
        entries.push({
          loc: `${settings.siteUrl}/search/categories/${toUrlPart(catBucket.key)}/museum/${mSlug}/gallery/${gSlug}`
        });
      });
    });

    return cb(null, sitemaps.concat(entries));
  });
};
