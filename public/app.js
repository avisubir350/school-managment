// Global variables
let currentUser = null;
let authToken = null;
let currentPage = 1;
const itemsPerPage = 10;

// API Base URL
const API_BASE = '/api';

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    // Check if user is already logged in
    const token = localStorage.getItem('authToken');
    const user = localStorage.getItem('currentUser');
    
    if (token && user) {
        authToken = token;
        currentUser = JSON.parse(user);
        showMainApp();
        loadDashboard();
    } else {
        showLoginScreen();
    }

    // Set up event listeners
    setupEventListeners();
    
    // Update current date
    updateCurrentDate();
});

// Set up event listeners
function setupEventListeners() {
    // Login form
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    
    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('data-section');
            if (section) {
                showSection(section);
                updateActiveNav(this);
            }
        });
    });

    // Logout button - add event listener when main app is shown
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            logout();
        });
    }

    // Search and filter inputs
    document.getElementById('studentSearch')?.addEventListener('input', debounce(loadStudents, 300));
    document.getElementById('studentClassFilter')?.addEventListener('change', loadStudents);
    document.getElementById('studentStatusFilter')?.addEventListener('change', loadStudents);
}

// Utility function for debouncing
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Authentication functions
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            authToken = data.data.token;
            currentUser = data.data.user;
            
            // Store in localStorage
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            showMainApp();
            loadDashboard();
            showNotification('Login successful!', 'success');
        } else {
            showNotification(data.message || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showNotification('Login failed. Please try again.', 'error');
    }
}

function logout() {
    try {
        console.log('Logout function called');
        
        // Clear authentication data
        authToken = null;
        currentUser = null;
        
        // Remove from localStorage
        localStorage.removeItem('authToken');
        localStorage.removeItem('currentUser');
        
        console.log('Auth data cleared');
        
        // Show login screen
        showLoginScreen();
        
        // Clear form fields
        document.getElementById('username').value = '';
        document.getElementById('password').value = '';
        
        // Show notification
        showNotification('Logged out successfully', 'info');
        
        console.log('Logout completed successfully');
    } catch (error) {
        console.error('Logout error:', error);
        // Force logout even if there's an error
        showLoginScreen();
        showNotification('Logged out', 'info');
    }
}

// UI functions
function showLoginScreen() {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('mainApp').classList.add('hidden');
}

function showMainApp() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('mainApp').classList.remove('hidden');
    
    // Update user info
    document.getElementById('userInfo').textContent = 
        `${currentUser.username} (${currentUser.role})`;
    
    // Set up logout button event listener
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        // Remove any existing event listeners
        logoutBtn.replaceWith(logoutBtn.cloneNode(true));
        const newLogoutBtn = document.getElementById('logoutBtn');
        newLogoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            console.log('Logout button clicked');
            logout();
        });
    }
}

function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.add('hidden');
    });
    
    // Show selected section
    document.getElementById(sectionName).classList.remove('hidden');
    
    // Load section data
    switch(sectionName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'students':
            loadStudents();
            loadClassesForFilter();
            break;
        case 'teachers':
            loadTeachers();
            break;
        case 'classes':
            loadClasses();
            break;
        case 'subjects':
            loadSubjects();
            break;
        case 'grades':
            loadGrades();
            break;
        case 'attendance':
            loadAttendance();
            break;
    }
}

function updateActiveNav(activeLink) {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    activeLink.classList.add('active');
}

function updateCurrentDate() {
    const now = new Date();
    const options = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        weekday: 'long'
    };
    document.getElementById('currentDate').textContent = 
        now.toLocaleDateString('en-US', options);
}

// API helper function
async function apiCall(endpoint, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        }
    };
    
    const finalOptions = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, finalOptions);
        const data = await response.json();
        
        if (response.status === 401) {
            // Token expired or invalid
            logout();
            return null;
        }
        
        return data;
    } catch (error) {
        console.error('API call error:', error);
        showNotification('Network error. Please try again.', 'error');
        return null;
    }
}

// Dashboard functions
async function loadDashboard() {
    try {
        // Load dashboard statistics
        const [studentsData, teachersData, classesData, subjectsData] = await Promise.all([
            apiCall('/students?limit=1'),
            apiCall('/teachers?limit=1'),
            apiCall('/classes?limit=1'),
            apiCall('/subjects?limit=1')
        ]);
        
        // Update stats cards
        if (studentsData?.data?.pagination) {
            document.getElementById('totalStudents').textContent = 
                studentsData.data.pagination.total_records;
        }
        
        if (teachersData?.data?.pagination) {
            document.getElementById('totalTeachers').textContent = 
                teachersData.data.pagination.total_records;
        }
        
        if (classesData?.data?.pagination) {
            document.getElementById('totalClasses').textContent = 
                classesData.data.pagination.total_records;
        }
        
        if (subjectsData?.data?.pagination) {
            document.getElementById('totalSubjects').textContent = 
                subjectsData.data.pagination.total_records;
        }
        
        // Load recent activities (mock data for now)
        loadRecentActivities();
        
    } catch (error) {
        console.error('Dashboard load error:', error);
    }
}

function loadRecentActivities() {
    const activities = [
        { icon: 'fas fa-user-plus', text: 'New student John Doe enrolled', time: '2 hours ago' },
        { icon: 'fas fa-chart-line', text: 'Math exam grades updated', time: '4 hours ago' },
        { icon: 'fas fa-calendar-check', text: 'Attendance marked for Class 10A', time: '6 hours ago' },
        { icon: 'fas fa-book', text: 'New subject Physics added', time: '1 day ago' },
        { icon: 'fas fa-user-graduate', text: 'Student Jane Smith graduated', time: '2 days ago' }
    ];
    
    const activitiesHtml = activities.map(activity => `
        <div class="d-flex align-items-center mb-3">
            <div class="flex-shrink-0">
                <i class="${activity.icon} text-primary"></i>
            </div>
            <div class="flex-grow-1 ms-3">
                <div class="fw-bold">${activity.text}</div>
                <small class="text-muted">${activity.time}</small>
            </div>
        </div>
    `).join('');
    
    document.getElementById('recentActivities').innerHTML = activitiesHtml;
}

// Students functions
async function loadStudents() {
    const search = document.getElementById('studentSearch')?.value || '';
    const classId = document.getElementById('studentClassFilter')?.value || '';
    const status = document.getElementById('studentStatusFilter')?.value || 'active';
    
    const queryParams = new URLSearchParams({
        page: currentPage,
        limit: itemsPerPage,
        search,
        class_id: classId,
        status
    });
    
    const data = await apiCall(`/students?${queryParams}`);
    
    if (data?.success) {
        displayStudents(data.data.students);
        displayPagination(data.data.pagination, 'studentsPagination', loadStudents);
    }
}

function displayStudents(students) {
    const tbody = document.getElementById('studentsTableBody');
    
    if (!students || students.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center">No students found</td></tr>';
        return;
    }
    
    const studentsHtml = students.map(student => `
        <tr>
            <td>${student.student_id}</td>
            <td>${student.first_name} ${student.last_name}</td>
            <td>${student.class_name || 'Not assigned'}</td>
            <td>
                <div>${student.phone || 'N/A'}</div>
                <small class="text-muted">${student.parent_phone || ''}</small>
            </td>
            <td>
                <span class="badge bg-${student.status === 'active' ? 'success' : 'secondary'}">
                    ${student.status}
                </span>
            </td>
            <td>
                <div class="btn-group btn-group-sm">
                    <button class="btn btn-outline-primary" onclick="viewStudent(${student.id})">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn btn-outline-warning" onclick="editStudent(${student.id})">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-outline-danger" onclick="deleteStudent(${student.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
    
    tbody.innerHTML = studentsHtml;
}

async function loadClassesForFilter() {
    const data = await apiCall('/classes?limit=100');
    
    if (data?.success) {
        const select = document.getElementById('studentClassFilter');
        const classSelect = document.getElementById('classId');
        
        const optionsHtml = data.data.classes.map(cls => 
            `<option value="${cls.id}">${cls.class_name} - ${cls.section}</option>`
        ).join('');
        
        if (select) {
            select.innerHTML = '<option value="">All Classes</option>' + optionsHtml;
        }
        
        if (classSelect) {
            classSelect.innerHTML = '<option value="">Select Class</option>' + optionsHtml;
        }
    }
}

function showAddStudentModal() {
    const modal = new bootstrap.Modal(document.getElementById('addStudentModal'));
    modal.show();
}

async function addStudent() {
    const formData = {
        student_id: document.getElementById('studentId').value,
        first_name: document.getElementById('firstName').value,
        last_name: document.getElementById('lastName').value,
        date_of_birth: document.getElementById('dateOfBirth').value,
        gender: document.getElementById('gender').value,
        phone: document.getElementById('phone').value,
        address: document.getElementById('address').value,
        parent_name: document.getElementById('parentName').value,
        parent_phone: document.getElementById('parentPhone').value,
        parent_email: document.getElementById('parentEmail').value,
        class_id: document.getElementById('classId').value || null
    };
    
    const data = await apiCall('/students', {
        method: 'POST',
        body: JSON.stringify(formData)
    });
    
    if (data?.success) {
        showNotification('Student added successfully!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('addStudentModal')).hide();
        document.getElementById('addStudentForm').reset();
        loadStudents();
    } else {
        showNotification(data?.message || 'Failed to add student', 'error');
    }
}

// Placeholder functions for other sections
function loadTeachers() {
    console.log('Loading teachers...');
}

function loadClasses() {
    console.log('Loading classes...');
}

function loadSubjects() {
    console.log('Loading subjects...');
}

function loadGrades() {
    console.log('Loading grades...');
}

function loadAttendance() {
    console.log('Loading attendance...');
}

// Student action functions
function viewStudent(id) {
    console.log('Viewing student:', id);
    showNotification('View student functionality coming soon!', 'info');
}

function editStudent(id) {
    console.log('Editing student:', id);
    showNotification('Edit student functionality coming soon!', 'info');
}

async function deleteStudent(id) {
    if (confirm('Are you sure you want to delete this student?')) {
        const data = await apiCall(`/students/${id}`, {
            method: 'DELETE'
        });
        
        if (data?.success) {
            showNotification('Student deleted successfully!', 'success');
            loadStudents();
        } else {
            showNotification(data?.message || 'Failed to delete student', 'error');
        }
    }
}

// Pagination function
function displayPagination(pagination, containerId, loadFunction) {
    const container = document.getElementById(containerId);
    
    if (!pagination || pagination.total_pages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let paginationHtml = '<nav><ul class="pagination pagination-sm">';
    
    // Previous button
    if (pagination.current_page > 1) {
        paginationHtml += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="changePage(${pagination.current_page - 1}, ${loadFunction.name})">
                    Previous
                </a>
            </li>
        `;
    }
    
    // Page numbers
    const startPage = Math.max(1, pagination.current_page - 2);
    const endPage = Math.min(pagination.total_pages, pagination.current_page + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHtml += `
            <li class="page-item ${i === pagination.current_page ? 'active' : ''}">
                <a class="page-link" href="#" onclick="changePage(${i}, ${loadFunction.name})">
                    ${i}
                </a>
            </li>
        `;
    }
    
    // Next button
    if (pagination.current_page < pagination.total_pages) {
        paginationHtml += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="changePage(${pagination.current_page + 1}, ${loadFunction.name})">
                    Next
                </a>
            </li>
        `;
    }
    
    paginationHtml += '</ul></nav>';
    container.innerHTML = paginationHtml;
}

function changePage(page, functionName) {
    currentPage = page;
    
    // Call the appropriate load function
    switch(functionName) {
        case 'loadStudents':
            loadStudents();
            break;
        case 'loadTeachers':
            loadTeachers();
            break;
        case 'loadClasses':
            loadClasses();
            break;
        // Add more cases as needed
    }
}

// Notification function
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `alert alert-${type === 'error' ? 'danger' : type} alert-dismissible fade show position-fixed`;
    notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    
    notification.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 5000);
}
