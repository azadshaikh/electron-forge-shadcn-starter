// appdmg expects sizeOf(path, callback). The root pins the file API from image-size 2.
const { callbackify } = require('node:util');
const { imageSizeFromFile } = require('image-size/fromFile');

module.exports = callbackify(imageSizeFromFile);
