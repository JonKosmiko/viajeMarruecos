import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
    initializeFirestore, 
    collection, 
    onSnapshot, 
    addDoc, 
    doc, 
    updateDoc, 
    deleteDoc, 
    query, 
    orderBy, 
    writeBatch, 
    enableIndexedDbPersistence 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// --- 1. CONFIGURACIÓN ---
const firebaseConfig = {
    apiKey: "AIzaSyAtF3luSbDybtN9O5ZIXfD0J3BZ6aiuviw",
    authDomain: "viajealbania.firebaseapp.com",
    projectId: "viajealbania",
    storageBucket: "viajealbania.firebasestorage.app",
    messagingSenderId: "172626121813",
    appId: "1:172626121813:web:ee830aeeddad75fa8d70dc"
};

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, { experimentalForceLongPolling: true });

// Habilitar persistencia local (Offline)
enableIndexedDbPersistence(db).catch((err) => {
    if (err.code == 'failed-precondition') console.warn('Persistencia falló: múltiples pestañas.');
    else if (err.code == 'unimplemented') console.warn('Navegador no soporta persistencia.');
});

const colRef = collection(db, "vinetas");

// --- 2. ELEMENTOS DEL DOM ---
const modal = document.querySelector("#formularioEdicion");
const editor = document.querySelector("#nuevoTexto");
const inputEncabezado = document.querySelector("#inputEncabezado");
const inputUrlImagen = document.querySelector("#inputUrlImagen");
const tipoVineta = document.querySelector("#tipoVineta");
const mainContenedor = document.querySelector('#contenedorVineta');
const btnResaltar = document.querySelector('#btnResaltar');
const gridGestion = document.querySelector('#gridGestion');
const btnGuardar = document.querySelector('#btnGuardar');
const btnCerrar = document.querySelector('#btnCerrar');
const btnCerrarGrid = document.querySelector('#btnCerrarGrid');
const headerTitulo = document.querySelector('#tituloApp');

const btnEnlace = document.querySelector('#btnEnlace');
const popover = document.querySelector('#popoverEnlace');
const inputLinkTexto = document.querySelector('#linkTexto');
const inputLinkUrl = document.querySelector('#linkUrl');
const btnConfirmarLink = document.querySelector('#btnConfirmarLink');
const btnCancelarLink = document.querySelector('#btnCancelarLink');

// Variables de estado
let vinetasDatos = [];
let indiceActual = 0;
let resaltadoActivo = false;
let touchS = { x: 0, y: 0 };
let rangoGuardado = null;
let sortableInstance = null;

// --- 3. FUNCIONES DE RENDERIZADO ---
const q = query(colRef, orderBy("orden", "asc"));
onSnapshot(q, (snapshot) => {
    vinetasDatos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderizar();
});

function renderizar() {
    if (vinetasDatos.length > 0 && indiceActual >= vinetasDatos.length) {
        indiceActual = vinetasDatos.length - 1;
    }

    if (!vinetasDatos || vinetasDatos.length === 0) {
        mainContenedor.innerHTML = `<div class="vineta"><p style="text-align:center;">¡Tu aventura comienza aquí!<br><br>Desliza hacia arriba para añadir la primera parada.</p></div>`;
        return;
    }

    const d = vinetasDatos[indiceActual] || vinetasDatos[0];
    let html = `<div class="vineta">`;
    if (d.encabezado) html += `<h3 class="titulo-vineta">${d.encabezado}</h3>`;
    if (d.tipo === 'imagen' && d.urlImagen) html += `<div class="contenedor-img-app"><img src="${d.urlImagen}"></div>`;
    html += `<div class="cuerpo-texto">${d.texto || ""}</div></div>`;
    mainContenedor.innerHTML = html;
}

// --- 4. GESTIÓN DEL EDITOR ---
tipoVineta.addEventListener('change', () => {
    inputUrlImagen.style.display = (tipoVineta.value === 'imagen') ? 'block' : 'none';
});

btnResaltar.addEventListener('mousedown', (e) => {
    e.preventDefault(); 
    const seleccion = window.getSelection();
    if (seleccion.rangeCount > 0) {
        const colorActual = document.queryCommandValue('foreColor');
        const nuevoColor = (colorActual === 'rgb(165, 42, 42)' || colorActual === '#a52a2a') ? '#000000' : '#a52a2a';
        document.execCommand('foreColor', false, nuevoColor);
        actualizarBotonUI();
    }
    editor.focus();
});

btnEnlace.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const seleccion = window.getSelection();
    if (seleccion.rangeCount > 0) {
        rangoGuardado = seleccion.getRangeAt(0).cloneRange();
        inputLinkTexto.value = seleccion.toString().trim();
    } else {
        rangoGuardado = null;
        inputLinkTexto.value = "";
    }
    inputLinkUrl.value = "https://";
    popover.style.display = 'flex';
    setTimeout(() => inputLinkTexto.focus(), 10);
});

btnConfirmarLink.addEventListener('click', () => {
    if (inputLinkTexto.value && inputLinkUrl.value !== "https://") {
        const link = document.createElement('a');
        link.href = inputLinkUrl.value;
        link.target = "_blank";
        link.innerText = inputLinkTexto.value;
        link.style.cssText = "color: #a52a2a; text-decoration: underline; font-weight: bold;";

        const seleccion = window.getSelection();
        seleccion.removeAllRanges();
        if (rangoGuardado) {
            seleccion.addRange(rangoGuardado);
            rangoGuardado.deleteContents();
            rangoGuardado.insertNode(link);
        } else {
            editor.appendChild(link);
        }
    }
    cerrarPopover();
});

btnCancelarLink.addEventListener('click', cerrarPopover);

function cerrarPopover() {
    popover.style.display = 'none';
    editor.focus();
}

function actualizarBotonUI() {
    const color = document.queryCommandValue('foreColor');
    resaltadoActivo = (color === 'rgb(165, 42, 42)');
    btnResaltar.classList.toggle('active', resaltadoActivo);
}

editor.addEventListener('mouseup', actualizarBotonUI);
editor.addEventListener('keyup', actualizarBotonUI);

// --- 5. CUADRÍCULA (GRID) ---
headerTitulo.addEventListener('click', () => {
    gridGestion.style.display = 'block';
    renderizarGrid();
});

function renderizarGrid() {
    const lista = document.querySelector('#listaSortable');
    if (sortableInstance) sortableInstance.destroy();

    lista.innerHTML = vinetasDatos.map((d, index) => `
        <div class="item-grid" data-id="${d.id}" data-index="${index}">
            <button class="btn-borrar-vineta" data-id="${d.id}">×</button>
            ${d.urlImagen ? `<img src="${d.urlImagen}">` : '<div class="placeholder-grid">Aa</div>'}
            <p>${(d.encabezado || d.texto || "").replace(/<[^>]*>/g, '').substring(0, 15)}...</p>
        </div>
    `).join('');

    lista.onclick = async (e) => {
        const id = e.target.getAttribute('data-id');
        if (e.target.classList.contains('btn-borrar-vineta')) {
            e.stopPropagation();
            if (confirm("¿Borrar parada?")) await deleteDoc(doc(db, "vinetas", id));
            return;
        }
        const item = e.target.closest('.item-grid');
        if (item) {
            indiceActual = parseInt(item.getAttribute('data-index'));
            renderizar();
            gridGestion.style.display = 'none';
        }
    };

    sortableInstance = new Sortable(lista, {
        animation: 150,
        ghostClass: 'sortable-ghost',
        delay: 100,
        delayOnTouchOnly: true,
        onEnd: async () => {
            const batch = writeBatch(db);
            Array.from(lista.children).forEach((item, i) => {
                batch.update(doc(db, "vinetas", item.getAttribute('data-id')), { orden: i });
            });
            await batch.commit();
        }
    });
}

btnCerrarGrid.addEventListener('click', () => gridGestion.style.display = 'none');

// --- 6. GUARDAR Y PROCESAR ---
async function procesarImagenEstiloPostal(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                const escala = Math.min(800 / img.width, 800 / img.height);
                canvas.width = img.width * escala; canvas.height = img.height * escala;
                ctx.filter = 'saturate(0.5) contrast(1.2) sepia(0.2)';
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                for (let i = 0; i < imageData.data.length; i += 4) {
                    const ruido = (Math.random() - 0.5) * 35;
                    imageData.data[i] += ruido; imageData.data[i+1] += ruido; imageData.data[i+2] += ruido;
                }
                ctx.putImageData(imageData, 0, 0);
                ctx.globalCompositeOperation = 'multiply';
                ctx.fillStyle = 'rgba(165, 42, 42, 0.1)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.6));
            };
        };
    });
}

btnGuardar.addEventListener('click', async () => {
    const archivo = inputUrlImagen.files[0];
    let imagenData = null;

    // 1. Procesamiento de imagen si es necesario
    if (tipoVineta.value === 'imagen') {
        if (archivo) {
            imagenData = await procesarImagenEstiloPostal(archivo);
        } else if (document.querySelector('#modo_editarVineta').checked) {
            // Si editamos y no hay archivo nuevo, mantenemos la que había
            imagenData = vinetasDatos[indiceActual]?.urlImagen;
        }
    }

    // 2. Validación: No guardar si está vacío
    if (editor.innerText.trim() === "" && !imagenData) return;

    const esEditar = document.querySelector('#modo_editarVineta').checked;
    const datos = {
        texto: editor.innerHTML,
        encabezado: inputEncabezado.value,
        tipo: tipoVineta.value,
        urlImagen: imagenData,
        fecha: new Date()
    };

    try {
        if (esEditar && vinetasDatos[indiceActual]) {
            // --- CASO EDICIÓN ---
            await updateDoc(doc(db, "vinetas", vinetasDatos[indiceActual].id), datos);
        } else {
            // --- CASO NUEVA VIÑETA (Inserción dinámica) ---
            const batch = writeBatch(db);
            
            // Calculamos el orden: justo después de la actual
            // Si no hay ninguna, empezamos en 0
            const nuevoOrden = vinetasDatos.length > 0 ? vinetasDatos[indiceActual].orden + 1 : 0;

            // Desplazamos las siguientes viñetas (+1) para hacer hueco
            vinetasDatos.forEach(v => {
                if (v.orden >= nuevoOrden) {
                    batch.update(doc(db, "vinetas", v.id), { orden: v.orden + 1 });
                }
            });

            // Creamos el nuevo documento dentro del mismo proceso (batch)
            const nuevaDocRef = doc(collection(db, "vinetas"));
            datos.orden = nuevoOrden;
            batch.set(nuevaDocRef, datos);

            await batch.commit();

            // Ajustamos el índice actual para que la app muestre la nueva nota al cerrar
            // Buscamos dónde ha quedado el nuevo orden en nuestro array local
            const nuevoIndice = vinetasDatos.findIndex(v => v.orden >= nuevoOrden);
            indiceActual = (nuevoIndice === -1) ? vinetasDatos.length : nuevoIndice;
        }

        // Limpieza y cierre
        inputUrlImagen.value = "";
        modal.close();
    } catch (e) {
        console.error("Error crítico al guardar:", e);
        alert("No se pudo guardar la nota. Revisa tu conexión.");
    }
});

// --- 7. NAVEGACIÓN ---
window.addEventListener('touchstart', e => { touchS.x = e.touches[0].screenX; touchS.y = e.touches[0].screenY; }, {passive: true});
window.addEventListener('touchend', e => {
    const diffX = touchS.x - e.changedTouches[0].screenX;
    const diffY = touchS.y - e.changedTouches[0].screenY;
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 70) {
        if (diffX > 0) indiceActual = (indiceActual + 1) % vinetasDatos.length;
        else indiceActual = (indiceActual - 1 + vinetasDatos.length) % vinetasDatos.length;
        renderizar();
    } else if (diffY > 70 && gridGestion.style.display !== 'block') {
        document.querySelector('#modo_nuevaVineta').checked = true;
        inputEncabezado.value = ""; editor.innerHTML = ""; inputUrlImagen.value = "";
        tipoVineta.value = "texto"; inputUrlImagen.style.display = 'none';
        modal.showModal();
    }
});

document.querySelector('.selector-modo').addEventListener('change', () => {
    if (document.querySelector('#modo_editarVineta').checked && vinetasDatos[indiceActual]) {
        const d = vinetasDatos[indiceActual];
        inputEncabezado.value = d.encabezado || ""; editor.innerHTML = d.texto || "";
        tipoVineta.value = d.tipo || "texto"; inputUrlImagen.style.display = (tipoVineta.value === 'imagen') ? 'block' : 'none';
    } else {
        inputEncabezado.value = ""; editor.innerHTML = ""; inputUrlImagen.value = "";
    }
});

btnCerrar.addEventListener('click', () => modal.close());