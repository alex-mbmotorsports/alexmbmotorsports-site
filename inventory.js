const inventoryGrid = document.querySelector("#featured-vehicles");
const inventoryStatus = document.querySelector("#inventory-status");

function parseInventory(html) {
  const sourceDocument = new DOMParser().parseFromString(html, "text/html");
  const nextDataScript = sourceDocument.querySelector("#__NEXT_DATA__");

  if (!nextDataScript?.textContent) {
    throw new Error("Inventory data was not found in the source page.");
  }

  const nextData = JSON.parse(nextDataScript.textContent);
  const rootQuery =
    nextData?.props?.pageProps?.initialApolloState?.ROOT_QUERY || {};

  const vehicleData = Object.entries(rootQuery).find(
    ([key, value]) =>
      key.startsWith("vehicleData(") && Array.isArray(value?.vehicles),
  )?.[1];

  if (!vehicleData?.vehicles?.length) {
    throw new Error("The source page did not return any vehicles.");
  }

  return vehicleData.vehicles
    .map((vehicle) => ({
      vin: vehicle.vin,
      year: vehicle.type?.year,
      make: vehicle.type?.make,
      model: vehicle.type?.model,
      trim: vehicle.type?.trim || "",
      bodyType: vehicle.bodyType || "",
      mileage: Number.isFinite(vehicle.mileage) ? vehicle.mileage : null,
      color: vehicle.exteriorColor || "",
      image: vehicle.imageUrl
        ? vehicle.imageUrl.replace(/\/344x258(?=$|\?)/, "/640x480")
        : "",
    }))
    .filter(
      (vehicle) =>
        vehicle.vin &&
        vehicle.year &&
        vehicle.make &&
        vehicle.model &&
        vehicle.image,
    );
}

function randomNumber() {
  if (window.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    window.crypto.getRandomValues(value);
    return value[0] / 4294967296;
  }

  return Math.random();
}

function shuffle(vehicles) {
  const shuffled = [...vehicles];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(randomNumber() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex],
      shuffled[index],
    ];
  }

  return shuffled;
}

function formatMileage(mileage) {
  return Number.isFinite(mileage)
    ? `${new Intl.NumberFormat("en-US").format(mileage)} miles`
    : "Mileage available on listing";
}

function vehicleName(vehicle) {
  return [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
    .filter(Boolean)
    .join(" ");
}

function askAlexUrl(vehicle) {
  const message = `Hi Alex, is the ${vehicleName(vehicle)} (VIN ending ${vehicle.vin.slice(
    -6,
  )}) still available?`;

  return `sms:+13475520503?body=${encodeURIComponent(message)}`;
}

function vehicleCard(vehicle) {
  const article = document.createElement("article");
  article.className = "vehicle-card";

  const imageLink = document.createElement("a");
  imageLink.className = "vehicle-photo";
  imageLink.href = askAlexUrl(vehicle);
  imageLink.setAttribute(
    "aria-label",
    `Ask Alex about the ${vehicleName(vehicle)}`,
  );

  const image = document.createElement("img");
  image.src = vehicle.image;
  image.alt = vehicleName(vehicle);
  image.loading = "lazy";
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";
  imageLink.append(image);

  const body = document.createElement("div");
  body.className = "vehicle-card-body";

  const label = document.createElement("p");
  label.className = "vehicle-label";
  label.textContent = [vehicle.bodyType, vehicle.color]
    .filter(Boolean)
    .join(" · ");

  const title = document.createElement("h3");
  title.textContent = vehicleName(vehicle);

  const details = document.createElement("p");
  details.className = "vehicle-details";
  details.textContent = formatMileage(vehicle.mileage);

  const action = document.createElement("a");
  action.className = "vehicle-action";
  action.href = askAlexUrl(vehicle);
  action.innerHTML =
    'Ask Alex about this vehicle <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"></path></svg>';

  body.append(label, title, details, action);
  article.append(imageLink, body);
  return article;
}

function showFallback() {
  inventoryGrid.className = "inventory-fallback";
  inventoryGrid.innerHTML = `
    <div>
      <strong>See everything currently available.</strong>
      <span>The featured selection could not load right now.</span>
    </div>
    <a class="button button-primary" href="https://www.mbmotorsports.com/used-vehicles/" target="_blank" rel="noreferrer">View all inventory</a>
  `;
  inventoryGrid.removeAttribute("aria-busy");
  inventoryStatus.hidden = true;
}

async function loadInventory() {
  try {
    const response = await fetch("/inventory-source", {
      headers: { Accept: "text/html,application/xhtml+xml" },
    });

    if (!response.ok) {
      throw new Error(`Inventory request returned ${response.status}.`);
    }

    const vehiclesFromSource = parseInventory(await response.text());
    const vehicles = Array.from(
      new Map(
        vehiclesFromSource.map((vehicle) => [vehicle.vin, vehicle]),
      ).values(),
    );

    if (vehicles.length < 4) {
      throw new Error("Not enough vehicles were returned.");
    }

    inventoryGrid.replaceChildren(
      ...shuffle(vehicles).slice(0, 4).map(vehicleCard),
    );
    inventoryGrid.className = "vehicle-grid";
    inventoryGrid.removeAttribute("aria-busy");
    inventoryStatus.textContent =
      "Selection changes each time the page is refreshed. Availability may change.";
  } catch (error) {
    console.error("Featured inventory failed to load:", error);
    showFallback();
  }
}

if (inventoryGrid && inventoryStatus) {
  loadInventory();
}
