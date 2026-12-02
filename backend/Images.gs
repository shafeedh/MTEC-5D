/**
 * Images Service for Google Drive
 * Stores packaging photographs in a dedicated Google Drive folder
 */

/**
 * Get or create the dedicated Drive folder for Mobile Card Manager images
 */
function getOrCreateImageFolder() {
  var folderName = getSetting('DRIVE_FOLDER_NAME') || 'Mobile_Card_Manager_Images';
  var folders = DriveApp.getFoldersByName(folderName);

  if (folders.hasNext()) {
    return folders.next();
  }

  var folder = DriveApp.createFolder(folderName);
  // Ensure files inside can be read by employees or web app
  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    Logger.log('Could not set public sharing on folder: ' + e);
  }
  return folder;
}

/**
 * Uploads a base64 encoded image to Google Drive
 * @param {string} base64Data Data URL (e.g. data:image/jpeg;base64,...) or raw base64 string
 * @param {string} fileName Optional filename
 * @returns {object} { fileId, fileUrl, webViewLink, thumbnailLink }
 */
function uploadCardImage(base64Data, fileName) {
  if (!base64Data) {
    throw new Error('Image data is required.');
  }

  var folder = getOrCreateImageFolder();
  var contentType = 'image/jpeg';
  var rawBase64 = base64Data;

  // Handle data URI scheme if present
  var match = base64Data.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    contentType = match[1];
    rawBase64 = match[2];
  }

  var decodedBytes = Utilities.base64Decode(rawBase64);
  var ext = contentType.indexOf('png') !== -1 ? '.png' : '.jpg';
  var name = fileName || ('card_' + Utilities.getUuid().substring(0, 8) + ext);

  var blob = Utilities.newBlob(decodedBytes, contentType, name);
  var file = folder.createFile(blob);

  // Set file sharing so it can be viewed in the web application
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    Logger.log('Sharing error on file: ' + err);
  }

  var fileId = file.getId();
  // Direct viewing URL for Google Drive files
  var directViewUrl = 'https://drive.google.com/uc?export=view&id=' + fileId;
  var webViewLink = file.getUrl();

  return {
    file_id: fileId,
    file_name: name,
    card_image_url: directViewUrl,
    web_view_link: webViewLink,
    size_bytes: file.getSize()
  };
}
