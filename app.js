const API_URL = 'http://localhost:3000';

const getElement = (selector) => document.querySelector(selector);
const getElements = (selector) => document.querySelectorAll(selector);

let currentSelectedSeats = [];
let confirmationResolver = null;
let confirmationTrigger = null;

function confirmAction(message, { title = 'Confirmar ação', confirmLabel = 'Confirmar', danger = false } = {}) {
    if (confirmationResolver) return Promise.resolve(false);

    const modal = getElement('#confirmModal');
    const confirmButton = getElement('#confirmAccept');
    getElement('#confirmTitle').textContent = title;
    getElement('#confirmMessage').textContent = message;
    confirmButton.textContent = confirmLabel;
    confirmButton.classList.toggle('danger-btn', danger);
    confirmationTrigger = document.activeElement;

    modal.classList.remove('hidden');
    confirmButton.focus();

    return new Promise(resolve => {
        confirmationResolver = resolve;
    });
}

function closeConfirmation(confirmed) {
    if (!confirmationResolver) return;

    const resolve = confirmationResolver;
    const trigger = confirmationTrigger;
    confirmationResolver = null;
    confirmationTrigger = null;
    getElement('#confirmModal').classList.add('hidden');
    resolve(confirmed);

    if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const indicator = document.createElement('span');
    indicator.className = 'toast-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.textContent = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';

    const text = document.createElement('span');
    text.className = 'toast-message';
    text.textContent = message;

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'toast-close';
    closeButton.setAttribute('aria-label', 'Fechar notificação');
    closeButton.textContent = '×';

    const removeToast = () => toast.remove();
    closeButton.addEventListener('click', removeToast);
    toast.append(indicator, text, closeButton);
    getElement('#toastContainer').appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('toast-visible'));
    window.setTimeout(removeToast, 5000);
}

getElement('#confirmCancel').addEventListener('click', () => closeConfirmation(false));
getElement('#confirmAccept').addEventListener('click', () => closeConfirmation(true));
getElement('#confirmModal').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeConfirmation(false);
});
document.addEventListener('keydown', event => {
    const modal = getElement('#confirmModal');
    if (modal.classList.contains('hidden')) return;

    if (event.key === 'Escape') {
        closeConfirmation(false);
    } else if (event.key === 'Tab') {
        const buttons = modal.querySelectorAll('button:not([disabled])');
        const firstButton = buttons[0];
        const lastButton = buttons[buttons.length - 1];

        if (event.shiftKey && document.activeElement === firstButton) {
            event.preventDefault();
            lastButton.focus();
        } else if (!event.shiftKey && document.activeElement === lastButton) {
            event.preventDefault();
            firstButton.focus();
        }
    }
});
let currentSalesPage = 1;
const SALES_PAGE_SIZE = 10;

getElements('.nav-btn').forEach(button => {
    button.addEventListener('click', (e) => {
        getElements('.nav-btn').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        
        getElements('.view-section').forEach(section => section.classList.add('hidden'));
        
        const viewName = e.target.dataset.view;
        const viewElement = document.getElementById(`view-${viewName}`);
        if(viewElement) {
            viewElement.classList.remove('hidden');
            loadViewData(viewName); 
        }
    });
});

function loadViewData(view) {
    if (view === 'movies') fetchMovies();
    if (view === 'rooms') fetchRooms();
    if (view === 'sessions') {
        fetchSessions();
        populateSessionFilters(); 
    }
    if (view === 'sales') fetchSales();
}

async function fetchMovies() {
    const list = getElement('#moviesList');
    list.innerHTML = '<p>Carregando filmes...</p>';

    const busca = getElement('#searchMovieInput').value;
    const categoria = getElement('#filterCategory').value;
    const classificacao = getElement('#filterRating').value;

    const query = new URLSearchParams();
    if (busca) query.append('busca', busca);
    if (categoria) query.append('categoria', categoria);
    if (classificacao) query.append('classificacao', classificacao);

    try {
        const res = await fetch(`${API_URL}/filmes?${query.toString()}`);
        const data = await res.json();

        if (!categoria) {
            updateCategoryFilter(data);
        }

        if (data.length === 0) {
            list.innerHTML = '<p>Nenhum filme encontrado.</p>';
            return;
        }

        list.innerHTML = data.map(m => `
            <div class="card">
                <div>
                    <h3>${m.titulo}</h3>
                    <p>${m.genero} • ${m.duracao} min</p>
                    <p>Classificação: ${m.classificacao}</p>
                </div>
                <div class="card-actions">
                    <button onclick="openMovieDetails('${m._id}')">Detalhes</button>
                    <button onclick="editMovie('${m._id}')">Editar</button>
                    <button onclick="deleteMovie('${m._id}')" style="color:#ff6b6b">Excluir</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        list.innerHTML = '<p>Erro ao conectar com o servidor.</p>';
        console.error(error);
    }
}

async function loadCategories() {
    try {
        const res = await fetch(`${API_URL}/filmes/generos`);
        const generos = await res.json();
        
        const select = document.getElementById('filterCategory');
        
        select.innerHTML = '<option value="">Todas as categorias</option>';
        
        generos.forEach(genero => {
            select.innerHTML += `<option value="${genero}">${genero}</option>`;
        });
    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
    }
}

function updateCategoryFilter(movies) {
    const select = getElement('#filterCategory');
    const currentVal = select.value;
    
    const categorias = [...new Set(movies.map(m => m.genero))];
    
    let html = '<option value="">Todas as categorias</option>';
    categorias.forEach(cat => {
        html += `<option value="${cat}">${cat}</option>`;
    });
    
    select.innerHTML = html;
    select.value = currentVal;
}

getElement('#movieForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = getElement('#movieId').value;
    const movieData = {
        titulo: getElement('#movieTitle').value,
        duracao: getElement('#movieDuration').value,
        classificacao: getElement('#movieRating').value,
        genero: getElement('#movieGenre').value,
        sinopse: getElement('#movieSynopsis').value
    };

    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/filmes/${id}` : `${API_URL}/filmes`;

    try {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(movieData)
        });

        if (res.ok) {
            showToast('Filme salvo com sucesso!');
            getElement('#movieModal').classList.add('hidden');
            fetchMovies();
        } else {
            showToast('Erro ao salvar filme.', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Erro de conexão.', 'error');
    }
});

window.editMovie = async function(id) {
    try {
        const res = await fetch(`${API_URL}/filmes/${id}`);
        const m = await res.json();

        getElement('#movieId').value = m._id;
        getElement('#movieTitle').value = m.titulo;
        getElement('#movieDuration').value = m.duracao;
        getElement('#movieRating').value = m.classificacao;
        getElement('#movieGenre').value = m.genero;
        getElement('#movieSynopsis').value = m.sinopse || '';

        getElement('#movieModal').classList.remove('hidden');
    } catch (err) {
        showToast('Erro ao carregar dados do filme.', 'error');
    }
};

window.openMovieDetails = async function(id) {
    const res = await fetch(`${API_URL}/filmes/${id}`);
    const m = await res.json();
    
    getElement('#detailsTitle').innerText = m.titulo;
    getElement('#detailsInfo').innerText = 
        `${m.genero} • ${m.duracao} min • Classificação ${m.classificacao}`;
    getElement('#detailsSynopsis').innerText = m.sinopse || 'Sem sinopse';
    
    getElement('#movieDetailsModal').classList.remove('hidden');
};

window.closeMovieDetails = () => getElement('#movieDetailsModal').classList.add('hidden');

getElement('#btnOpenMovieForm').onclick = () => {
    getElement('#movieForm').reset();
    getElement('#movieId').value = ''; 
    getElement('#movieModal').classList.remove('hidden');
};

getElement('#btnCancelMovie').onclick = () => getElement('#movieModal').classList.add('hidden');

window.deleteMovie = async function(id) {
    const confirmed = await confirmAction('Tem certeza que deseja excluir este filme?', {
        title: 'Excluir filme?',
        confirmLabel: 'Excluir',
        danger: true
    });
    if (!confirmed) return;

    try {
        const res = await fetch(`${API_URL}/filmes/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao excluir filme');

        showToast('Filme excluído com sucesso!');
        fetchMovies();
    } catch (error) {
        console.error(error);
        showToast(error.message || 'Erro ao excluir filme.', 'error');
    }
};

getElement('#searchMovieInput').addEventListener('input', fetchMovies);
getElement('#filterCategory').addEventListener('change', fetchMovies);
getElement('#filterRating').addEventListener('change', fetchMovies);

async function fetchRooms() {
    const container = getElement('#roomsContainer');
    container.innerHTML = '<p>Carregando salas...</p>';

    try {
        const res = await fetch(`${API_URL}/salas`);
        const rooms = await res.json();

        container.innerHTML = rooms.map(room => {
            let seatsHtml = '';
            for(let i=0; i<room.capacidade; i++) {
                seatsHtml += `<div class="seat free"></div>`;
            }

            return `
                <div class="room-card">
                    <div class="room-header">
                        <h3>${room.nome} <small>(${room.capacidade} lugares)</small></h3>
                        <span class="status-badge ${room.ativa ? 'status-active' : 'status-inactive'}">
                            ${room.ativa ? 'Ativa' : 'Inativa'}
                        </span>
                    </div>
                    <div class="seat-map">
                        ${seatsHtml}
                    </div>
                    <div style="margin-top: 15px;">
                        <button onclick="toggleRoomStatus('${room._id}', ${!room.ativa})">
                            ${room.ativa ? 'Desativar Sala' : 'Ativar Sala'}
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        container.innerHTML = '<p>Erro ao carregar salas.</p>';
    }
}

getElement('#btnShowRoomForm').onclick = () => {
    getElement('#roomForm').reset();
    getElement('#roomsContainer').classList.add('hidden');
    getElement('#roomFormContainer').classList.remove('hidden');
};

getElement('#btnCancelRoom').onclick = () => {
    getElement('#roomFormContainer').classList.add('hidden');
    getElement('#roomsContainer').classList.remove('hidden');
};

getElement('#roomForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const roomData = {
        nome: getElement('#roomName').value.trim(),
        capacidade: Number(getElement('#roomCapacity').value)
    };

    try {
        const res = await fetch(`${API_URL}/salas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(roomData)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao cadastrar sala');

        showToast('Sala cadastrada com sucesso!');
        getElement('#roomFormContainer').classList.add('hidden');
        getElement('#roomsContainer').classList.remove('hidden');
        fetchRooms();
    } catch (error) {
        showToast(error.message, 'error');
    }
});

window.toggleRoomStatus = async function(id, newStatus) {
    try {
        const res = await fetch(`${API_URL}/salas/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ativa: newStatus })
        });
        if (!res.ok) throw new Error('Erro ao alterar status da sala');
        fetchRooms();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

async function populateSessionFilters() {
    try {
        const [filmes, salas] = await Promise.all([
            fetch(`${API_URL}/filmes`).then(r => r.json()),
            fetch(`${API_URL}/salas`).then(r => r.json())
        ]);

        const filterMovie = getElement('#sessionFilterMovie');
        const filterRoom = getElement('#sessionFilterRoom');

        const currentMovie = filterMovie.value;
        const currentRoom = filterRoom.value;

        filterMovie.innerHTML = '<option value="">Filtrar Filme</option>' + 
            filmes.map(f => `<option value="${f._id}">${f.titulo}</option>`).join('');
        
        filterRoom.innerHTML = '<option value="">Filtrar Sala</option>' + 
            salas.map(s => `<option value="${s._id}">${s.nome}</option>`).join('');

        filterMovie.value = currentMovie;
        filterRoom.value = currentRoom;
        
    } catch (e) {
        console.error("Erro ao popular filtros de sessão", e);
    }
}

async function fetchSessions() {
    const upcomingList = getElement('#upcomingSessionsList');
    const pastList = getElement('#pastSessionsList');
    upcomingList.innerHTML = '<p>Carregando...</p>';
    pastList.innerHTML = '';
    
    const filmeId = getElement('#sessionFilterMovie').value;
    const salaId  = getElement('#sessionFilterRoom').value;
    const data    = getElement('#sessionFilterDate').value;

    const query = new URLSearchParams();
    if (filmeId) query.append('filmeId', filmeId);
    if (salaId)  query.append('salaId', salaId);
    if (data)    query.append('data', data); 

    try {
        const res = await fetch(`${API_URL}/sessoes/search?${query.toString()}`);
        const sessions = await res.json();

        if (!sessions.length) {
            const emptyMessage = '<p class="empty-state empty-state--neutral">Nenhuma sessão corresponde aos filtros.</p>';
            upcomingList.innerHTML = emptyMessage;
            pastList.innerHTML = '';
            getElement('#upcomingSessionCount').innerText = '0';
            getElement('#pastSessionCount').innerText = '0';
            return;
        }

        const startTime = session => new Date(`${session.data}T${session.horario}`).getTime();
        const upcoming = sessions
            .filter(isSessionAvailable)
            .sort((a, b) => startTime(a) - startTime(b));
        const past = sessions
            .filter(session => !isSessionAvailable(session))
            .sort((a, b) => startTime(b) - startTime(a));
        const renderSessions = items => items.map(s => `
            <div class="session-item">
                <div>
                    <strong>${s.filme ? s.filme.titulo : 'Filme Removido'}</strong>
                    <div>
                        ${s.sala ? s.sala.nome : 'Sala Removida'} 
                        - ${s.data.split('-').reverse().join('/')} às ${s.horario}
                    </div>
                </div>
                <div>
                    <button onclick="editSession('${s._id}')">Editar</button>
                    <button onclick="deleteSession('${s._id}')" style="color:#ff6b6b">
                        Excluir
                    </button>
                </div>
            </div>
        `).join('');

        upcomingList.innerHTML = upcoming.length
            ? renderSessions(upcoming)
            : '<p class="empty-state empty-state--neutral">Nenhuma sessão futura. Use “Criar Sessão” para cadastrar a programação.</p>';
        pastList.innerHTML = past.length
            ? renderSessions(past)
            : '<p class="empty-state empty-state--neutral">Ainda não há sessões passadas.</p>';
        getElement('#upcomingSessionCount').innerText = upcoming.length;
        getElement('#pastSessionCount').innerText = past.length;
    } catch (e) {
        console.error(e);
        upcomingList.innerHTML = '<p class="empty-state">Erro ao carregar sessões.</p>';
        pastList.innerHTML = '';
    }
}

getElement('#sessionFilterMovie').addEventListener('change', fetchSessions);
getElement('#sessionFilterRoom').addEventListener('change', fetchSessions);
getElement('#sessionFilterDate').addEventListener('change', fetchSessions);

window.editSession = async function(id) {
    try {
        const res = await fetch(`${API_URL}/sessoes/search`); 
        const sessoes = await res.json();
        const s = sessoes.find(x => x._id === id);

        if (!s) {
            showToast('Sessão não encontrada.', 'error');
            return;
        }

        await loadSessionFormOptions();

        getElement('#sessionId').value = s._id;
        getElement('#sessionMovieSelect').value = s.filme._id;
        getElement('#sessionRoomSelect').value = s.sala._id;
        getElement('#sessionDate').value = s.data;
        getElement('#sessionTime').value = s.horario;
        getElement('#sessionPrice').value = s.preco;

        getElement('#sessionsListContainer').classList.add('hidden');
        getElement('#sessionFormContainer').classList.remove('hidden');
    } catch(e) {
        console.error(e);
        showToast('Erro ao editar sessão.', 'error');
    }
};

window.deleteSession = async function(id) {
    const confirmed = await confirmAction('Tem certeza que deseja excluir esta sessão?', {
        title: 'Excluir sessão?',
        confirmLabel: 'Excluir',
        danger: true
    });
    if (!confirmed) return;
    await fetch(`${API_URL}/sessoes/${id}`, { method: 'DELETE' });
    fetchSessions();
};

async function loadSessionFormOptions() {
    const filmesRes = await fetch(`${API_URL}/filmes`);
    const salasRes = await fetch(`${API_URL}/salas`);
    const filmes = await filmesRes.json();
    const salas = await salasRes.json();

    const movieSelect = getElement('#sessionMovieSelect');
    const roomSelect = getElement('#sessionRoomSelect');

    movieSelect.innerHTML = filmes.map(f => `<option value="${f._id}">${f.titulo}</option>`).join('');
    roomSelect.innerHTML = salas.map(s => `<option value="${s._id}">${s.nome}</option>`).join('');
}

getElement('#btnShowSessionForm').onclick = async () => {
    getElement('#sessionsListContainer').classList.add('hidden');
    getElement('#sessionFormContainer').classList.remove('hidden');
    getElement('#sessionForm').reset();
    getElement('#sessionId').value = ''; 
    await loadSessionFormOptions();
};

getElement('#btnCancelSession').onclick = () => {
    getElement('#sessionFormContainer').classList.add('hidden');
    getElement('#sessionsListContainer').classList.remove('hidden');
};

getElement('#sessionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = getElement('#sessionId').value;

    const sessao = {
        filme: getElement('#sessionMovieSelect').value,
        sala: getElement('#sessionRoomSelect').value,
        data: getElement('#sessionDate').value,
        horario: getElement('#sessionTime').value,
        preco: Number(getElement('#sessionPrice').value)
    };

    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/sessoes/${id}` : `${API_URL}/sessoes`;

    try {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sessao)
        });

        if (!res.ok) throw new Error('Erro ao salvar');

        showToast(id ? 'Sessão atualizada!' : 'Sessão criada!');
        
        getElement('#sessionFormContainer').classList.add('hidden');
        getElement('#sessionsListContainer').classList.remove('hidden');
        fetchSessions();
    } catch (err) {
        showToast('Erro: ' + err.message, 'error');
    }
});

async function fetchSales() {
    const list = getElement('#salesList');
    const pagination = getElement('#salesPagination');
    list.innerHTML = '<p>Carregando...</p>';
    pagination.classList.add('hidden');

    try {
        const busca = getElement('#searchSaleInput').value.trim();
        const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
        const res = await fetch(`${API_URL}/vendas${query}`);
        if (!res.ok) throw new Error('Erro ao carregar vendas');
        const vendas = await res.json();

        if (vendas.length === 0) {
            list.innerHTML = '<p>Nenhuma venda encontrada.</p>';
            pagination.innerHTML = '';
            return;
        }

        const totalPages = Math.ceil(vendas.length / SALES_PAGE_SIZE);
        currentSalesPage = Math.min(currentSalesPage, totalPages);
        const pageStart = (currentSalesPage - 1) * SALES_PAGE_SIZE;
        const vendasDaPagina = vendas.slice(pageStart, pageStart + SALES_PAGE_SIZE);

        list.innerHTML = vendasDaPagina.map(v => {
            const filme = v.sessao?.filme;
            const sala = v.sessao?.sala;
            const hasMissingReferences = !v.sessao || !filme || !sala;

            return `
                <div class="card">
                    <div>
                        <h3>Venda #${v._id.substr(-6)}</h3>
                        <p>Cliente: ${v.comprador}</p>
                        ${hasMissingReferences
                            ? '<p class="missing-reference" role="status">Cadastro da sessão incompleto; filme ou sala não encontrado.</p>'
                            : ''}
                        <p>Filme: ${filme ? filme.titulo : 'Não disponível'}</p>
                        <p>Sala: ${sala ? sala.nome : 'Não disponível'}</p>
                        <p>Assentos: ${v.assentos.join(', ')}</p>
                    </div>
                    <div class="total-display" style="margin-top:10px; font-size: 0.9em">
                        R$ ${v.valorTotal ? v.valorTotal.toFixed(2) : '-'}
                    </div>
                    <button onclick="cancelSale('${v._id}')" style="color:#ff6b6b">
                        Cancelar venda
                    </button>
                </div>
            `;
        }).join('');

        if (totalPages > 1) {
            pagination.innerHTML = `
                <button type="button" data-page-step="-1" ${currentSalesPage === 1 ? 'disabled' : ''}>Anterior</button>
                <span aria-live="polite">Página ${currentSalesPage} de ${totalPages} · ${vendas.length} vendas</span>
                <button type="button" data-page-step="1" ${currentSalesPage === totalPages ? 'disabled' : ''}>Próxima</button>
            `;
            pagination.classList.remove('hidden');
            pagination.querySelector('[data-page-step="-1"]').addEventListener('click', () => {
                currentSalesPage -= 1;
                fetchSales();
            });
            pagination.querySelector('[data-page-step="1"]').addEventListener('click', () => {
                currentSalesPage += 1;
                fetchSales();
            });
        } else {
            pagination.innerHTML = '';
        }
    } catch(e) { console.error(e); }
}

getElement('#searchSaleInput').addEventListener('input', () => {
    currentSalesPage = 1;
    fetchSales();
});

window.cancelSale = async function(id) {
    const confirmed = await confirmAction('Cancelar esta venda também liberará os assentos. Deseja continuar?', {
        title: 'Cancelar venda?',
        confirmLabel: 'Cancelar venda',
        danger: true
    });
    if (!confirmed) return;

    try {
        const res = await fetch(`${API_URL}/vendas/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao cancelar venda');
        fetchSales();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

function isSessionAvailable(session) {
    const start = new Date(`${session.data}T${session.horario}`);
    return !Number.isNaN(start.getTime()) && start >= new Date();
}

getElement('#btnShowSaleForm').onclick = async () => {
    getElement('#salesListContainer').classList.add('hidden');
    getElement('#saleFormContainer').classList.remove('hidden');
    getElement('#saleForm').reset();
    getElement('#availableSeatsDisplay').innerText = '-';
    getElement('#saleTotalValue').innerText = '0,00';
    getElement('#saleSeatsInput').value = '';
    
    const res = await fetch(`${API_URL}/sessoes/search`); 
    const sessions = (await res.json()).filter(isSessionAvailable);
    
    const select = getElement('#saleSessionSelect');
    select.innerHTML = '<option value="">Selecione a Sessão</option>';
    select.innerHTML += sessions.map(s => `
        <option value="${s._id}" data-price="${s.preco}">
            ${s.filme ? s.filme.titulo : 'S/ Filme'} | ${s.data} - ${s.horario} | ${s.sala ? s.sala.nome : 'S/ Sala'}
        </option>
    `).join('');

    const noSessionsAvailable = sessions.length === 0;
    getElement('#saleSessionEmptyState').classList.toggle('hidden', !noSessionsAvailable);
    select.disabled = noSessionsAvailable;
    getElement('#saleSeatsInput').disabled = noSessionsAvailable;
    getElement('#btnCompleteSale').disabled = noSessionsAvailable;
};

getElement('#btnOpenSessionScheduling').addEventListener('click', () => {
    getElement('[data-view="sessions"]').click();
    getElement('#btnShowSessionForm').click();
});

getElement('#btnCancelSale').onclick = () => {
    getElement('#saleFormContainer').classList.add('hidden');
    getElement('#salesListContainer').classList.remove('hidden');
};

getElement('#saleSeatsInput').addEventListener('click', () => {
    const sessaoId = getElement('#saleSessionSelect').value;
    if (!sessaoId) {
        showToast('Selecione uma sessão primeiro.', 'info');
        getElement('#seatSelectionHint').classList.remove('hidden');
        return;
    }
    getElement('#seatSelectionHint').classList.add('hidden');
    openSeatMap(sessaoId);
});

function updateSaleTotal() {
    const select = getElement('#saleSessionSelect');
    const price = parseFloat(select.options[select.selectedIndex].dataset.price || 0);
    const seats = getElement('#saleSeatsInput').value.split(',').filter(x => x).length;
    getElement('#saleTotalValue').innerText = (price * seats).toFixed(2);
    getElement('#availableSeatsDisplay').innerText = seats > 0 ? `${seats} assento(s)` : '-';
}

async function openSeatMap(sessaoId) {
    const resSessao = await fetch(`${API_URL}/sessoes/search`);
    const sessoes = await resSessao.json();
    const sessao = sessoes.find(s => s._id === sessaoId);

    if (!sessao || !sessao.sala) {
        showToast('Erro ao carregar sala desta sessão.', 'error');
        return;
    }

    const resOcupados = await fetch(`${API_URL}/vendas/assentos/${sessaoId}`);
    const ocupados = await resOcupados.json();

    const seatMap = getElement('#seatMap');
    seatMap.innerHTML = '';
    
    currentSelectedSeats = []; 

    for (let i = 1; i <= sessao.sala.capacidade; i++) {
        const seat = document.createElement('div');
        const isOccupied = ocupados.includes(i);
        
        seat.className = `seat ${isOccupied ? 'occupied' : 'free'}`;
        seat.innerText = i;
        
        if(isOccupied) {
            seat.style.backgroundColor = '#e74c3c';
            seat.style.cursor = 'not-allowed';
        } else {
            seat.onclick = () => toggleSeatSelection(i, seat);
        }
        
        seatMap.appendChild(seat);
    }
    
    getElement('#seatModal').classList.remove('hidden');
}

function toggleSeatSelection(num, seatElem) {
    const index = currentSelectedSeats.indexOf(num);
    if(index === -1) {
        currentSelectedSeats.push(num);
        seatElem.style.backgroundColor = '#27ae60'; 
    } else {
        currentSelectedSeats.splice(index, 1);
        seatElem.style.backgroundColor = '#34495e'; 
    }
}

window.closeSeatModal = function() {
    currentSelectedSeats.sort((a,b) => a - b);
    getElement('#saleSeatsInput').value = currentSelectedSeats.join(',');
    updateSaleTotal();
    getElement('#seatModal').classList.add('hidden');
};


getElement('#saleForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const select = getElement('#saleSessionSelect');
    const price = parseFloat(select.options[select.selectedIndex].dataset.price || 0);
    const assentosStr = getElement('#saleSeatsInput').value; 
    
    if (!assentosStr) {
        showToast('Selecione ao menos um assento.', 'info');
        return;
    }

    const assentosArray = assentosStr.split(',').map(num => parseInt(num.trim()));

    const novaVenda = {
        sessao: select.value, 
        assentos: assentosArray,
        comprador: getElement('#saleCustomerName').value,
        valorTotal: price * assentosArray.length
    };

    try {
        const res = await fetch(`${API_URL}/vendas`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(novaVenda)
        });

        if(res.ok) {
            showToast('Venda realizada!');
            getElement('#saleFormContainer').classList.add('hidden');
            getElement('#salesListContainer').classList.remove('hidden');
            fetchSales();
        } else {
            const err = await res.json();
            showToast('Erro: ' + (err.error || 'Falha na venda'), 'error');
        }
    } catch(e) {
        showToast('Erro de conexão.', 'error');
    }
});

loadViewData('movies');
loadCategories();