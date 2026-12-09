---
id: data-hosting
title: Data Hosting
slug: /data-hosting
---

Vitessce is a "serverless" tool, and can read data hosted in object stores or static web servers, such as AWS S3. In fact, this means that both the Vitessce viewer static web app and your data resources can be hosted in this way.

## Private data

Keep private datasets behind an authenticated endpoint. If storage credentials need to stay on your server, serve the viewer and data from the same origin and have the data endpoint check the user's session. Examples below for AWS S3 and Google Cloud describe public buckets.

For example, have the user sign in before opening the viewer. The browser sends the session cookie to a same-origin data endpoint. The endpoint checks which data the user may read and uses a short-lived, read-only access token to fetch those files from storage. Add the endpoint to the dataset's `files` array:

```js
const privateFile = {
  fileType: 'obsEmbedding.csv',
  url: '/data/embedding.csv',
  options: { obsIndex: 'id', obsEmbedding: ['x', 'y'] },
  requestInit: { credentials: 'same-origin' },
};
```

Some file loaders also accept an `Authorization` header through [`requestInit.headers`](/docs/view-config-js/). A bearer token in the configuration can be inspected in the browser, copied into exports or share links, or recorded in logs. Set the public [`logLevel` prop](/docs/js-react-vitessce/#loglevel) to `"warn"` to reduce logging. It can take effect after the initial configuration has already been logged, so keep tokens and signed URLs out of the configuration. If a dataset uses multiple protected URLs, such as an OME-TIFF and its offsets file, verify that each request reaches an endpoint authorized for that user.

For a cross-origin endpoint, configure [CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) to allow the viewer's origin and the methods used by the loader, typically `GET` and sometimes `HEAD`. Allow the `Authorization` header explicitly in preflight responses. If the format uses byte ranges, allow `Range` and expose response headers the loader reads, such as `Content-Range` and `Accept-Ranges`. CORS lets the browser read the response after the server authorizes the request.

## AWS S3

When using AWS S3, you will need to ensure that your bucket objects are readable by the outside world.
Configure the following in your bucket's `Permissions` tab.

### Block public access (bucket settings)

- Block all public access: off

### Bucket Policy

For a bucket named `foo-bar`, you will need to add the following in `Permissions` > `Bucket policy`:

```json
{
  "Version": "2012-10-17",
  "Id": "Policy12345",
  "Statement": [
    {
      "Sid": "Stmt6789",
      "Effect": "Allow",
      "Principal": "*",
      "Action": [
        "s3:GetObject",
        "s3:GetObjectAcl",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::foo-bar",
        "arn:aws:s3:::foo-bar/*"
      ]
    }
  ]
}
```

:::tip
Remember to change `foo-bar` to your bucket name in the "Resource" field.
:::

### Cross-origin resource sharing (CORS)

Add the following CORS configuration to the bucket to allow files to be read from other domains.

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": ["Content-Range"],
    "MaxAgeSeconds": 3000
  }
]
```

## Google Cloud

First ensure that your bucket has fully public permissions for reading data - grant full read permissions to the user `allUsers` - then use the following cors config along with the command `gsutil cors set my-config.json gs://my-bucket`:

```json title="my-config.json"
[
  {
    "origin": ["*"],
    "responseHeader": [
      "Content-Type",
      "Accept-Ranges",
      "Content-Range",
      "Content-Encoding",
      "Content-Length",
      "Access-Control-Allow-Origin",
      "Access-Control-Allow-Methods",
      "Range"
    ],
    "method": ["OPTIONS", "GET", "HEAD"],
    "maxAgeSeconds": 3600
  }
]
```

<!--
## Zenodo

TODO
-->

## GitHub Pages

Simply add your data files to the `gh-pages` branch of your repository, enable GitHub Pages in the repository settings tab, and add a `.nojekyll` file to the root of the `gh-pages` branch.

Note: OME-TIFF files hosted on GitHub Pages are currently not supported, as GitHub Pages does not support HTTP requests with the `Range` header.

The Vitessce web application (in addition to the data) can be hosted using GitHub Pages. For more details, see the [tutorial](/docs/tutorial-gh-pages/).

## Hugging Face

When hosting a Zarr store in a public Hugging Face dataset repository, upload the store as a directory and preserve its internal layout. Use the URL for file contents as the store's base URL. In a Hugging Face folder link, replace `/tree/<revision>/` with `/resolve/<revision>/`, keeping the revision and the rest of the path the same.

For example, this [SpatialData folder](https://huggingface.co/datasets/cornhundred/SpatialData_with_spatial_tiles/tree/main/pancreas_full.zarr) has this store URL:

```text
https://huggingface.co/datasets/cornhundred/SpatialData_with_spatial_tiles/resolve/main/pancreas_full.zarr
```

[Open the example in the Vitessce App](https://app.vitessce.io/#?edit=false&source=https%3A%2F%2Fhuggingface.co%2Fdatasets%2Fcornhundred%2FSpatialData_with_spatial_tiles%2Fresolve%2Fmain%2Fpancreas_full.zarr%24spatialdata.zarr).

Here, because the `.zarr` suffix is ambiguous regarding which type of object it contains (e.g., it does not use the more specific `.sdata.zarr` suffix), the App's `source` parameter specifies the store URL followed by `$spatialdata.zarr`. (This suffix handling is not HuggingFace-specific and would similarly apply to the other hosting platforms).


## Local

Before uploading data to a cloud object store, you may want to work with the data locally.
Vitessce supports local file URLs.
To serve data locally, any web server that can serve a directory should work, but we recommend [`http-server`](https://www.npmjs.com/package/http-server), which can be installed with Homebrew (on macOS) or NPM:

```sh
brew install http-server
# or
npm install --global http-server
```

Then, navigate to your data directory and run the server:

```sh
http-server ./ --cors -p 9000
```

And make sure that the `url` values in your Vitessce view config point to the local files:

```json
...,
"datasets": [
    {
        "uid": "my-dataset",
        "name": "My amazing dataset",
        "files": [
            {
                "fileType": "obsEmbedding.csv",
                "url": "http://localhost:9000/path/to/my-local-file.csv",
                ...
            }
        ]
    }
],
...
```
