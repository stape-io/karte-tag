const computeEffectiveTldPlusOne = require('computeEffectiveTldPlusOne');
const createRegex = require('createRegex');
const generateRandom = require('generateRandom');
const getAllEventData = require('getAllEventData');
const getCookieValues = require('getCookieValues');
const getEventData = require('getEventData');
const getRequestHeader = require('getRequestHeader');
const getTimestampMillis = require('getTimestampMillis');
const getType = require('getType');
const JSON = require('JSON');
const logToConsole = require('logToConsole');
const makeInteger = require('makeInteger');
const makeNumber = require('makeNumber');
const makeString = require('makeString');
const Math = require('Math');
const Object = require('Object');
const sendHttpRequest = require('sendHttpRequest');
const setCookie = require('setCookie');

/*==============================================================================
==============================================================================*/

const VISITOR_ID_COOKIE_NAME = 'stape_karte_vid';
// Visitor ID cookie set by the KARTE web SDK (edge.js). It is only read, never written, by this tag.
const KARTE_WEB_VISITOR_ID_COOKIE_NAME = 'krt.vis';

const eventData = getAllEventData();

if (shouldExitEarly(data, eventData)) return;

const userId = getUserId(data, eventData);
const visitorId = getVisitorId(data, eventData);
setVisitorIdCookie(data, visitorId);

const requestBody = mapEvent(data, eventData, userId, visitorId);

const invalidOrMissingFields = validateRequestBody(data, requestBody);
if (invalidOrMissingFields) {
  log({
    Name: 'KARTE',
    Type: 'Message',
    EventName: requestBody.event.event_name,
    Message: '🛑 [ERROR] Request was not sent.',
    Reason: invalidOrMissingFields
  });

  return data.gtmOnFailure();
}

sendRequest(data, requestBody);

if (data.useOptimisticScenario) {
  return data.gtmOnSuccess();
}

/*==============================================================================
  Vendor related functions
==============================================================================*/

function getUserId(data, eventData) {
  if (isValidValue(data.userId)) return makeString(data.userId);

  if (isUIFieldTrue(data.autoMapUserIdentifiers) && isValidValue(eventData.user_id)) {
    return makeString(eventData.user_id);
  }
}

function getVisitorId(data, eventData) {
  if (isValidValue(data.visitorId)) return makeString(data.visitorId);

  if (!isUIFieldTrue(data.autoMapUserIdentifiers)) return;

  const visitorIdFromKarteWebSdk = getCookieValues(KARTE_WEB_VISITOR_ID_COOKIE_NAME)[0];
  if (visitorIdFromKarteWebSdk) return visitorIdFromKarteWebSdk;

  const visitorIdFromCookie = getCookieValues(VISITOR_ID_COOKIE_NAME)[0];
  if (visitorIdFromCookie) return visitorIdFromCookie;

  if (isValidValue(eventData.client_id)) return makeString(eventData.client_id);

  if (isUIFieldTrue(data.setVisitorIdCookie)) return generateUUID();
}

function setVisitorIdCookie(data, visitorId) {
  if (!isUIFieldTrue(data.setVisitorIdCookie) || !visitorId) return;

  setCookie(
    VISITOR_ID_COOKIE_NAME,
    visitorId,
    {
      domain: getCookieDomain(data.cookieDomain),
      samesite: data.cookieSameSite || 'Lax',
      path: '/',
      secure: true,
      httpOnly: isUIFieldTrue(data.cookieHttpOnly),
      'max-age': 60 * 60 * 24 * makeInteger(data.cookieExpiration || 365)
    },
    false
  );
}

function buildKeys(data, userId, visitorId) {
  const keysType = data.keysType || 'auto';

  if (keysType === 'user_id') return userId ? { user_id: userId } : {};
  if (keysType === 'visitor_id') return visitorId ? { visitor_id: visitorId } : {};

  // The API accepts either user_id or visitor_id in "keys", never both.
  if (userId) return { user_id: userId };
  if (visitorId) return { visitor_id: visitorId };
  return {};
}

function sanitizeEventName(eventName) {
  const invalidCharsRegex = createRegex('[^a-z0-9_]', 'g');
  let name = makeString(eventName).trim().toLowerCase();
  if (invalidCharsRegex) name = name.replace(invalidCharsRegex, '_');
  while (name.charAt(0) === '_') name = name.substring(1);
  return name;
}

function getEventName(data, eventData) {
  if (data.eventNameSetup === 'standard') return data.eventNameStandard;
  if (data.eventNameSetup === 'custom') return data.eventNameCustom;

  const eventName = eventData.event_name;
  if (!eventName) return;

  const gaToKarteEventName = {
    purchase: 'buy',
    sign_up: 'signup',
    generate_lead: 'contact',
    login: 'login',
    view_item: 'view_item'
  };

  return gaToKarteEventName[eventName] || sanitizeEventName(eventName);
}

function getItems(eventData) {
  if (getType(eventData.items) === 'array') return eventData.items;
  if (getType(eventData.ecommerce) === 'object' && getType(eventData.ecommerce.items) === 'array') {
    return eventData.ecommerce.items;
  }
}

function mapItem(item) {
  const karteItem = {};
  if (getType(item) !== 'object') return karteItem;

  if (isValidValue(item.item_id)) karteItem.item_id = makeString(item.item_id);
  if (isValidValue(item.item_name)) karteItem.name = makeString(item.item_name);
  const price = isValidValue(item.price) ? roundValue(item.price) : undefined;
  if (isValidValue(price)) karteItem.price = price;
  const quantity = isValidValue(item.quantity) ? makeNumber(item.quantity) : undefined;
  if (isValidValue(quantity)) karteItem.quantity = quantity;
  if (isValidValue(item.item_category)) karteItem.l_category_name = makeString(item.item_category);
  if (isValidValue(item.item_category2)) {
    karteItem.s_category_name = makeString(item.item_category2);
  }
  if (isValidValue(item.item_brand)) karteItem.brand_name = makeString(item.item_brand);

  return karteItem;
}

function addAutoMappedEventValues(eventName, eventData, values) {
  const items = getItems(eventData);
  let valueFromItems;
  let quantityFromItems;

  if (items) {
    values.items = items.map(mapItem);

    quantityFromItems = 0;
    values.items.forEach((item) => {
      const quantity = isValidValue(item.quantity) ? item.quantity : 1;
      if (isValidValue(item.price)) valueFromItems = (valueFromItems || 0) + quantity * item.price;
      quantityFromItems += quantity;
    });
  }

  let value;
  if (isValidValue(eventData.value)) value = roundValue(eventData.value);
  else if (isValidValue(valueFromItems)) value = roundValue(valueFromItems);

  if (eventName === 'buy') {
    if (isValidValue(eventData.transaction_id)) {
      values.transaction_id = makeString(eventData.transaction_id);
    }
    if (isValidValue(value)) values.revenue = value;
    if (isValidValue(eventData.tax)) values.tax = roundValue(eventData.tax);
    if (isValidValue(eventData.shipping)) values.shipping = roundValue(eventData.shipping);
  } else if (eventName === 'cart') {
    if (isValidValue(value)) values.price = value;
    if (items) {
      values.quantity = quantityFromItems;
      values.status = items.length > 0;
    }
  }

  return values;
}

function getFirstString(value) {
  const valueType = getType(value);
  if (valueType === 'array') return getFirstString(value[0]);
  if (valueType === 'string' && value !== '') return value;
  if (valueType === 'number') return makeString(value);
}

function addUserData(data, eventData, values) {
  if (isUIFieldTrue(data.autoMapUserData)) {
    const eventDataUserData = getType(eventData.user_data) === 'object' ? eventData.user_data : {};
    const address =
      getType(eventDataUserData.address) === 'array'
        ? eventDataUserData.address[0]
        : eventDataUserData.address;
    const eventDataAddress = getType(address) === 'object' ? address : {};

    const autoMappedUserData = {
      email: getFirstString(
        eventData.email ||
          eventData.email_address ||
          eventDataUserData.email ||
          eventDataUserData.email_address
      ),
      phone: getFirstString(eventData.phone_number || eventDataUserData.phone_number),
      first_name: getFirstString(eventData.first_name || eventDataAddress.first_name),
      last_name: getFirstString(eventData.last_name || eventDataAddress.last_name)
    };

    Object.keys(autoMappedUserData).forEach((key) => {
      if (autoMappedUserData[key]) values[key] = autoMappedUserData[key];
    });
  }

  if (data.userDataList) {
    data.userDataList.forEach((d) => (values[d.name] = normalizeValue(d.name, d.value)));
  }

  return values;
}

function mapEvent(data, eventData, userId, visitorId) {
  const eventName = getEventName(data, eventData);
  const values = {};

  if (isUIFieldTrue(data.autoMapEventValues)) {
    addAutoMappedEventValues(eventName, eventData, values);
  }

  if (eventName === 'identify') {
    if (userId) values.user_id = userId;
    addUserData(data, eventData, values);
  }

  if (data.eventValuesList) {
    data.eventValuesList.forEach((d) => (values[d.name] = normalizeValue(d.name, d.value)));
  }

  return {
    keys: buildKeys(data, userId, visitorId),
    event: {
      event_name: eventName,
      values: values
    }
  };
}

function validateRequestBody(data, requestBody) {
  if (!data.accessToken) return 'Access Token is missing.';

  const keys = requestBody.keys;
  if (!keys.user_id && !keys.visitor_id) {
    if (data.keysType === 'user_id') return 'User ID is missing.';
    if (data.keysType === 'visitor_id') return 'Visitor ID is missing.';
    return 'User ID or Visitor ID is missing.';
  }

  const event = requestBody.event;
  const eventName = event.event_name;
  if (!eventName) return 'Event Name is missing.';

  if (getType(eventName) !== 'string' || eventName.match('^[a-z0-9_]+$') === null) {
    return (
      'Event Name "' +
      eventName +
      '" is invalid. Only lowercase letters (a-z), numbers (0-9) and underscores (_) are allowed.'
    );
  }

  if (eventName.charAt(0) === '_') {
    return (
      'Event Name "' + eventName + '" is invalid. Names starting with "_" are reserved by KARTE.'
    );
  }

  const eventNamesNotAllowedByApi = [
    'page',
    'req',
    'enter_group',
    'leave_group',
    'view',
    'group',
    'message_send',
    'date',
    'message_open',
    'message_click',
    'message_clicked',
    'message_close'
  ];
  if (eventNamesNotAllowedByApi.indexOf(eventName) !== -1) {
    return 'Event Name "' + eventName + '" cannot be sent through the KARTE API.';
  }

  if (eventName === 'identify' && !event.values.user_id) {
    return 'User ID is required in the identify event values.';
  }
}

function generateRequestUrl(data) {
  const baseUrl = data.apiRegion === 'jp' ? 'https://api-jp.karte.io' : 'https://api.karte.io';
  return baseUrl + '/v2/track/event/write';
}

function generateRequestOptions(data) {
  return {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + data.accessToken,
      'Content-Type': 'application/json'
    }
  };
}

function sendRequest(data, requestBody) {
  const requestUrl = generateRequestUrl(data);
  const requestOptions = generateRequestOptions(data);

  return sendHttpRequest(requestUrl, requestOptions, JSON.stringify(requestBody))
    .then((result) => {
      if (!data.useOptimisticScenario) {
        return result.statusCode >= 200 && result.statusCode < 300
          ? data.gtmOnSuccess()
          : data.gtmOnFailure();
      }
    })
    .catch(() => {
      if (!data.useOptimisticScenario) return data.gtmOnFailure();
    });
}

/*==============================================================================
  Helpers
==============================================================================*/

function getUrl(eventData) {
  return eventData.page_location || getRequestHeader('referer') || eventData.page_referrer;
}

function shouldExitEarly(data, eventData) {
  if (!isConsentGivenOrNotRequired(data, eventData)) {
    data.gtmOnSuccess();
    return true;
  }

  const url = getUrl(eventData);
  if (url && url.lastIndexOf('https://gtm-msr.appspot.com/', 0) === 0) {
    data.gtmOnSuccess();
    return true;
  }

  return false;
}

function getCookieDomain(defaultCookieDomain) {
  return !defaultCookieDomain || defaultCookieDomain === 'auto'
    ? computeEffectiveTldPlusOne(getEventData('page_location') || getRequestHeader('referer')) ||
        'auto'
    : defaultCookieDomain;
}

function normalizeValue(name, value) {
  const numberFields = ['revenue', 'tax', 'shipping', 'price', 'quantity'];
  const booleanFields = ['subscription', 'phone_subscribe', 'status'];

  if (numberFields.indexOf(name) !== -1 && getType(value) === 'string' && value.trim() !== '') {
    const numberValue = makeNumber(value);
    return numberValue === numberValue ? numberValue : value;
  }

  if (booleanFields.indexOf(name) !== -1) {
    if (value === 'true') return true;
    if (value === 'false') return false;
  }

  return value;
}

function isUIFieldTrue(field) {
  return [true, 'true'].indexOf(field) !== -1;
}

function isValidValue(value) {
  const valueType = getType(value);
  return valueType !== 'null' && valueType !== 'undefined' && value !== '' && value === value;
}

function roundValue(value) {
  const numberValue = makeNumber(value);
  if (numberValue !== numberValue) return undefined;
  return Math.round(numberValue * 100) / 100;
}

function random() {
  return generateRandom(1000000000000000, 10000000000000000) / 10000000000000000;
}

function generateUUID() {
  function s(n) {
    return h((random() * (1 << (n << 2))) ^ getTimestampMillis()).slice(-n);
  }
  function h(n) {
    return (n | 0).toString(16);
  }
  return [
    s(4) + s(4),
    s(4),
    '4' + s(3),
    h(8 | (random() * 4)) + s(3),
    getTimestampMillis().toString(16).slice(-10) + s(2)
  ].join('-');
}

function isConsentGivenOrNotRequired(data, eventData) {
  if (data.consentRequirement !== 'required') return true;

  const consentTypes =
    getType(data.requiredConsentTypes) === 'array' ? data.requiredConsentTypes : [];
  const requiredConsentTypes = consentTypes
    .map((row) => row.consentType)
    .filter((consentType) => ['ad_storage', 'analytics_storage'].indexOf(consentType) !== -1);

  if (!requiredConsentTypes.length) return true;

  return requiredConsentTypes.every((consentType) => isConsentTypeGranted(consentType, eventData));
}

function isConsentTypeGranted(consentType, eventData) {
  if (eventData.consent_state) return !!eventData.consent_state[consentType];
  const xGaGcs = eventData['x-ga-gcs'] || ''; // x-ga-gcs is a string like "G110"
  const xGaGcsIndex = consentType === 'ad_storage' ? 2 : 3;
  return xGaGcs[xGaGcsIndex] === '1';
}

function log(rawDataToLog) {
  rawDataToLog.TraceId = getRequestHeader('trace-id');
  logToConsole(JSON.stringify(rawDataToLog));
}
