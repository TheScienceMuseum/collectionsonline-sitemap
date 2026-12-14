const TypeMapping = require('./type-mapping');
const getChildImages = require('./get-child-images');
const slug = require('slug');

module.exports = (hit, elastic, settings, cb) => {
  const type = TypeMapping.toExternal(hit._source['@datatype'].base);
  const id = TypeMapping.toExternal(hit._id);
  const slugValue = hit._source.summary ? slug(hit._source.summary.title, { lower: true }) : false;
  const loc = slugValue ? `${settings.siteUrl}/${type}/${id}/${slugValue}` : `${settings.siteUrl}/${type}/${id}`;
  let lastmodDate = new Date(hit._source['@admin'].processed);
  const excluded = settings.minLastmodExclude && settings.minLastmodExclude.indexOf(type) !== -1;
  if (settings.minLastmod && !excluded && lastmodDate < new Date(settings.minLastmod)) {
    lastmodDate = new Date(settings.minLastmod);
  }
  const lastmod = lastmodDate.toISOString();
  const title = hit._source.summary ? hit._source.summary.title : null;

  const ownImages = (hit._source.multimedia || []).reduce(function (acc, media) {
    if (media['@processed'] && media['@processed'].large) {
      const entry = { 'image:loc': settings.imageSiteUrl + '/' + media['@processed'].large.location };
      if (title) entry['image:title'] = title;
      if (media.title && media.title.value) entry['image:caption'] = media.title.value;
      acc.push(entry);
    }
    return acc;
  }, []);

  if (!hit._source.child) {
    return finish(ownImages);
  }

  const parentUid = hit._source['@admin'].uid;

  getChildImages(elastic, settings, parentUid, function (err, childImages) {
    if (err) return finish(ownImages);

    const seen = new Set(ownImages.map(function (i) { return i['image:loc']; }));
    childImages.forEach(function (img) {
      if (!seen.has(img['image:loc'])) {
        seen.add(img['image:loc']);
        if (title) img['image:title'] = title;
        ownImages.push(img);
      }
    });

    finish(ownImages);
  });

  function finish (images) {
    const entry = {
      loc,
      lastmod
    };
    if (images.length) entry['image:image'] = images;
    cb(null, entry);
  }
};
