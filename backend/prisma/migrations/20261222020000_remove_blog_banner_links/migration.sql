UPDATE `banners` SET `linkUrl` = NULL
WHERE `position` = 'HOME_BLOG' AND `linkUrl` IS NOT NULL;
