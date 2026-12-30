// ../web/src/lib/product/identity.ts
var developer = {
	name: "CodeNova Innovations Limited",
	registration: "RC 7144941",
	website: "https://codenova-in.com",
	email: "hello@codenova.cc"
};
var release = "0.1.0";
var defaultBrand = {
	name: "MicroAccess",
	customLogo: false
};
var information = {
	about: "About",
	support: "Support",
	privacy: "Privacy",
	terms: "Terms"
};
function isInformationSection(value) {
	return Object.hasOwn(information, value);
}
export { release as a, isInformationSection as i, developer as n, information as r, defaultBrand as t };

//# sourceMappingURL=identity.js.map