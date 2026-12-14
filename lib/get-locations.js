const encodeFilterValue = require('./encode-filter-value');

module.exports = (elastic, settings, sitemaps, cb) => {
  const opts = {
    body: {
      size: 0,
      aggregations: {
        display_values: {
          terms: { size: 500, field: 'ondisplay.value.keyword' }
        }
      }
    }
  };

  elastic.search(opts, function (err, data) {
    if (err) return cb(err);
    const buckets = data.body.aggregations.display_values.buckets;
    const entries = [];

    // settings.museums is the definitive allowlist of valid museum names.
    // Only these museums get top-level /search/museum/<slug> URLs, preventing
    // non-museum locations (e.g. 'Science and Innovation Park') from being
    // included. Museum names must match the exact ondisplay.value.keyword value.
    const validMuseums = new Set(settings.museums || []);

    // Generate a museum-level URL for each valid museum
    validMuseums.forEach(function (name) {
      entries.push({ loc: `${settings.siteUrl}/search/museum/${encodeFilterValue(name)}` });
    });

    // Generate museum+gallery URLs from combined entries for valid museums only
    buckets.forEach(function (bucket) {
      const commaIdx = bucket.key.indexOf(', ');
      if (commaIdx === -1) return;
      const museumName = bucket.key.substring(0, commaIdx);
      if (!validMuseums.has(museumName)) return;
      const galleryName = bucket.key.substring(commaIdx + 2);
      entries.push({ loc: `${settings.siteUrl}/search/museum/${encodeFilterValue(museumName)}/gallery/${encodeFilterValue(galleryName)}` });
    });

    return cb(null, sitemaps.concat(entries));
  });
};
