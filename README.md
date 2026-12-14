# collectionsonline-sitemap

An AWS lambda for generating a sitemap.xml and storing it to S3.

## Getting started

1. Install [Node.js](https://nodejs.org/en/) 24.x LTS (use [nvm](https://github.com/nvm-sh/nvm): `nvm use`)
2. Install dependencies: `npm install`
3. Copy `settings.json.template` to `settings.json` in the project root

## Settings

### `siteUrl`
The base URL of the collections online website.

### `sitemapUrl`
The base URL of the S3 bucket where the sitemaps are stored.

### `maxSitemapUrls`
The maximum number of URLs to include in each sitemap file. Recommended: `10000` — keeps files well under the 50MB/50,000 URL spec limits, especially with image entries included.

### `pageSize`
The size of the pages retrieved from elasticsearch.

### `tmpDir`
Temporary directory where the sitemap files are stored. For running on AWS this should be set to `/tmp` but recommended to be `tmp` for local dev.

### `elasticsearch`
Connection details for the elasticsearch index to use. `node` is the full URL, including the username and password.

On AWS, `ELASTICSEARCH_HOST` must be the Elasticsearch server's **private** address, because the Lambda runs inside the VPC (see [Network](#network)).

### `museums`
The definitive allowlist of valid museum names. Only museums in this list get top-level `/search/museum/<slug>` URLs and gallery/category sub-URLs — all other `ondisplay.value.keyword` values (standalone galleries, non-museum locations, etc.) are ignored. Values must match the exact ES string, e.g. `"Science Museum"` produces `/search/museum/science-museum`.

### `s3`
AWS S3 `region` and `bucket` name for where to put the sitemap files.

There are no credentials in the settings: on AWS, the Lambda's execution role provides access. The role needs `s3:PutObject` and `s3:PutObjectAcl` on the objects in the bucket, because files are uploaded as `public-read`. When running locally, the AWS SDK uses your own credentials, e.g. from `AWS_PROFILE`.

## Environment variables

### `SITEMAP_MIN_LASTMOD`

Set this on the Lambda to force Google to recrawl all pages after a design change (e.g. a new page layout or component).

When set, any record whose `processed` date is older than the value will have its `lastmod` floored to this date, making Google treat the page as recently updated. Records that are already newer than this date are unaffected.

**Format:** ISO 8601 date string, e.g. `2024-06-01T00:00:00.000Z`

**Usage:**
1. Set `SITEMAP_MIN_LASTMOD` on the Lambda environment to the date of your design change
2. Optionally set `SITEMAP_MIN_LASTMOD_EXCLUDE` to defer expensive record types (see below)
3. Run the sitemap generator — all pages will appear updated to Google
4. Wait for Google to recrawl (check Search Console)
5. Remove the environment variable(s) once recrawling is complete

### `SITEMAP_MIN_LASTMOD_EXCLUDE`

A comma-separated list of record types to exempt from the `SITEMAP_MIN_LASTMOD` floor. Pages of these types will keep their original `lastmod` date and will not be marked as recently updated.

**Format:** One or more of `objects`, `people`, `documents` — e.g. `documents` or `documents,people`

**Example use case:** Documents are large and expensive for Google to reprocess. Set `SITEMAP_MIN_LASTMOD_EXCLUDE=documents` to reindex objects and people first, then remove the exclusion in a later run to pick up documents.

## Network

The Lambda runs inside a VPC, because Elasticsearch is not reachable from the public internet. It can only reach:

* Elasticsearch, on its private address
* S3 in eu-west-1, through a gateway endpoint in the VPC

It has no general internet access, so calls to any other host (search engine pings, fetching site pages, third-party APIs) will fail unless the network setup is changed first.

## Deploy

The Lambda already exists and is triggered once a day. Deploying means uploading a new ZIP to it.

1. Make sure `settings.json` has the production settings, as it is included in the ZIP

2. Install just the dependencies needed for running the lambda

    ```sh
    rm -rf node_modules
    npm install --production
    ```

3. Zip the lambda ready for upload. This empties `dist` first, so move the previous ZIP elsewhere if you want to keep it for a rollback

    ```sh
    npm run build # Built ZIP can be found in dist/sitemap-vX.Y.Z.zip
    ```

4. Upload the ZIP to the existing function, either in the AWS console (**Code** > **Upload from** > **.zip file**) or with the AWS CLI

    ```sh
    aws lambda update-function-code --function-name <FUNCTION_NAME> --zip-file fileb://dist/sitemap-vX.Y.Z.zip
    ```

The function's configuration should be:

* **Runtime** Node.js 24.x
* **Handler** "index.handler"
* **Memory** 1024 MB
* **Timeout** 15 minutes

### Manual runs

To run the Lambda without waiting for the daily trigger, invoke it asynchronously:

```sh
aws lambda invoke --function-name <FUNCTION_NAME> --invocation-type Event /dev/null
```

Don't use a synchronous invoke. The AWS CLI times out after 60 seconds and retries, which starts duplicate runs.
