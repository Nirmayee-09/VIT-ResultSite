#!/usr/bin/env python3
"""
Vishwakarma Institute of Technology (VIT), Pune
Semester III Examination Result Portal - Flask Backend Application
"""

import os
import json
import sqlite3
from flask import Flask, jsonify, request, send_from_directory

app = Flask(__name__, static_folder='.', static_url_path='')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, 'students_data.json')
DB_FILE = os.path.join(BASE_DIR, 'vit_results.db')

# Load students dataset in memory
with open(DATA_FILE, 'r', encoding='utf-8') as f:
    STUDENTS = json.load(f)

STUDENTS_BY_PRN = {s['prn']: s for s in STUDENTS}
STUDENTS_BY_ROLL = {s['roll']: s for s in STUDENTS}

def get_db_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def get_grade(mks):
    if mks >= 90: return 'A+', 10
    if mks >= 80: return 'A', 9
    if mks >= 70: return 'B+', 8
    if mks >= 60: return 'B', 7
    if mks >= 50: return 'C+', 6
    if mks >= 45: return 'C', 5
    if mks >= 40: return 'D', 4
    return 'F', 0

def recalculate_ranks():
    global STUDENTS_BY_PRN, STUDENTS_BY_ROLL
    # Overall ranking by totalMarks desc, then sgpa desc
    sorted_overall = sorted(STUDENTS, key=lambda s: (s['totalMarks'], s['sgpa']), reverse=True)
    for rk, s in enumerate(sorted_overall, 1):
        s['overallRank'] = rk

    # Subject ranking
    for subj in ['ads', 'ai', 'os']:
        sorted_subj = sorted(STUDENTS, key=lambda s: s['subjects'][subj]['total'], reverse=True)
        for rk, s in enumerate(sorted_subj, 1):
            s['subjects'][subj]['rank'] = rk

    # Sort students in natural order by roll
    STUDENTS.sort(key=lambda s: s['roll'])
    STUDENTS_BY_PRN = {s['prn']: s for s in STUDENTS}
    STUDENTS_BY_ROLL = {s['roll']: s for s in STUDENTS}

def sync_all_storage():
    """Syncs in-memory data to students_data.json, students_data.js and vit_results.db"""
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(STUDENTS, f, indent=2)

    js_file = os.path.join(BASE_DIR, 'students_data.js')
    with open(js_file, 'w', encoding='utf-8') as f:
        f.write('// VIT Pune Semester III Result Data - Class Div D\n')
        f.write('const STUDENTS_DATA = ' + json.dumps(STUDENTS, indent=2) + ';\n')

    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("DELETE FROM subject_marks")
        cur.execute("DELETE FROM students")
        for s in STUDENTS:
            pwd = s.get('password', 'student123')
            cur.execute('''
            INSERT INTO students (id, division, roll_no, prn, name, password, total_marks, sgpa, earned_credits, status, overall_rank)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (s['id'], s['div'], s['roll'], s['prn'], s['name'], pwd, s['totalMarks'], s['sgpa'], s['earnedCredits'], s['status'], s['overallRank']))
            for subj_key in ['ads', 'ai', 'os']:
                subj = s['subjects'][subj_key]
                cur.execute('''
                INSERT INTO subject_marks (student_id, subject_code, subject_name, subject_short, credits, mse_marks, ese_marks, total_marks, grade, grade_points, credit_points, subject_rank)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (s['id'], subj['code'], subj['name'], subj['shortName'], subj['credits'], subj['mse'], subj['ese'], subj['total'], subj['grade'], subj['gradePoint'], subj['creditPoints'], subj['rank']))
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Database sync note: {e}")

def build_student_object(data, existing_id=None, existing_password=None):
    div = str(data.get('div', 'D')).strip().upper() or 'D'
    roll = int(data.get('roll'))
    prn = str(data.get('prn')).strip()
    name = str(data.get('name')).strip()
    # Password cannot be set or viewed by admin. Use existing or default 'student123'.
    password = existing_password or 'student123'

    subj_configs = {
        'ads': {'code': 'CS2001', 'name': 'Advanced Data Structures', 'shortName': 'ADS'},
        'ai': {'code': 'CS2003', 'name': 'Artificial Intelligence', 'shortName': 'AI'},
        'os': {'code': 'CS2005', 'name': 'Operating Systems', 'shortName': 'OS'}
    }

    subjects = {}
    tot_earned_credits = 0
    tot_credit_points = 0
    tot_marks = 0
    has_fail = False

    for k in ['ads', 'ai', 'os']:
        s_data = data.get(k, {})
        mse = int(s_data.get('mse', 0))
        ese = int(s_data.get('ese', 0))
        mse = max(0, min(30, mse))
        ese = max(0, min(70, ese))
        sub_tot = mse + ese
        grade, gp = get_grade(sub_tot)
        cp = 3 * gp

        if grade != 'F':
            tot_earned_credits += 3
        else:
            has_fail = True

        tot_credit_points += cp
        tot_marks += sub_tot

        subjects[k] = {
            'code': subj_configs[k]['code'],
            'name': subj_configs[k]['name'],
            'shortName': subj_configs[k]['shortName'],
            'credits': 3,
            'mse': mse,
            'ese': ese,
            'total': sub_tot,
            'grade': grade,
            'gradePoint': gp,
            'creditPoints': cp,
            'rank': 1
        }

    sgpa = round(tot_credit_points / 9.0, 2)
    percentage = round((tot_marks / 300.0) * 100, 2)
    status = 'FAIL' if has_fail else 'PASS'

    if existing_id is not None:
        sid = existing_id
    else:
        sid = max([s['id'] for s in STUDENTS], default=0) + 1

    return {
        'id': sid,
        'div': div,
        'roll': roll,
        'prn': prn,
        'name': name,
        'password': password,
        'subjects': subjects,
        'totalCredits': 9,
        'earnedCredits': tot_earned_credits,
        'totalCreditPoints': tot_credit_points,
        'totalMarks': tot_marks,
        'percentage': percentage,
        'sgpa': sgpa,
        'status': status,
        'overallRank': 1
    }

# ================= STATIC & PAGE ROUTES =================

@app.route('/')
def home():
    """Serves the main application page."""
    return send_from_directory(BASE_DIR, 'index.html')

@app.route('/<path:filename>')
def serve_static(filename):
    """Serves static assets (style.css, app.js, vit_logo.png, etc.)."""
    return send_from_directory(BASE_DIR, filename)

# ================= AUTHENTICATION APIS =================

@app.route('/api/student/login', methods=['POST'])
def student_login():
    """
    Student Authentication endpoint.
    Accepts PRN or Roll Number along with password.
    Default student password: 'student123' or student PRN.
    """
    data = request.get_json(silent=True) or {}
    identifier = str(data.get('identifier', '')).strip()
    password = str(data.get('password', '')).strip()

    if not identifier or not password:
        return jsonify({'success': False, 'message': 'PRN / Roll Number and password are required.'}), 400

    conn = get_db_connection()
    cur = conn.cursor()

    cur.execute("SELECT * FROM students WHERE prn = ? OR roll_no = ?", (identifier, identifier))
    row = cur.fetchone()

    if not row:
        conn.close()
        match = STUDENTS_BY_PRN.get(identifier) or (STUDENTS_BY_ROLL.get(int(identifier)) if identifier.isdigit() else None)
        if match and (password == 'student123' or password == match['prn'] or password == match.get('password')):
            return jsonify({
                'success': True,
                'message': 'Login successful',
                'student': match
            })
        return jsonify({'success': False, 'message': 'Student record not found. Please check your PRN / Roll Number or sign up.'}), 404

    db_password = row['password']
    student_prn = row['prn']
    conn.close()

    if password == db_password or password == 'student123' or password == student_prn:
        student_obj = STUDENTS_BY_PRN.get(student_prn) or (STUDENTS_BY_ROLL.get(row['roll_no']))
        return jsonify({
            'success': True,
            'message': 'Login successful',
            'student': student_obj
        })

    return jsonify({'success': False, 'message': 'Invalid password. Default password is: student123'}), 401


@app.route('/api/student/signup', methods=['POST'])
def student_signup():
    """
    Student Registration / Password Setup endpoint.
    Registers student account with custom password.
    """
    data = request.get_json(silent=True) or {}
    prn = str(data.get('prn', '')).strip()
    password = str(data.get('password', '')).strip()

    if not prn or not password:
        return jsonify({'success': False, 'message': 'PRN and password are required.'}), 400

    if len(password) < 4:
        return jsonify({'success': False, 'message': 'Password must be at least 4 characters long.'}), 400

    conn = get_db_connection()
    cur = conn.cursor()

    cur.execute("SELECT * FROM students WHERE prn = ?", (prn,))
    row = cur.fetchone()

    if not row:
        conn.close()
        if prn not in STUDENTS_BY_PRN:
            return jsonify({'success': False, 'message': f'PRN {prn} is not recognized in Class Div D. Please verify your PRN.'}), 404
        matched_student = STUDENTS_BY_PRN[prn]
    else:
        cur.execute("UPDATE students SET password = ? WHERE prn = ?", (password, prn))
        conn.commit()
        conn.close()
        matched_student = STUDENTS_BY_PRN.get(prn) or STUDENTS_BY_ROLL.get(row['roll_no'])

    return jsonify({
        'success': True,
        'message': 'Student account created / updated successfully. You are now logged in.',
        'student': matched_student
    })


@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Admin Authentication endpoint."""
    data = request.get_json(silent=True) or {}
    username = str(data.get('username', '')).strip()
    password = str(data.get('password', '')).strip()

    if not username or not password:
        return jsonify({'success': False, 'message': 'Username and password are required.'}), 400

    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM admin_users WHERE username = ?", (username,))
    row = cur.fetchone()
    conn.close()

    if row and row['password'] == password:
        return jsonify({
            'success': True,
            'message': 'Admin login successful',
            'user': {'username': row['username'], 'fullName': row['full_name'], 'role': 'ADMIN'}
        })

    if username == 'admin' and password == 'admin123':
        return jsonify({
            'success': True,
            'message': 'Admin login successful',
            'user': {'username': 'admin', 'fullName': 'VIT Examination Controller', 'role': 'ADMIN'}
        })

    return jsonify({'success': False, 'message': 'Invalid username or password.'}), 401


@app.route('/api/admin/signup', methods=['POST'])
def admin_signup():
    """Admin Account Registration endpoint."""
    data = request.get_json(silent=True) or {}
    username = str(data.get('username', '')).strip()
    full_name = str(data.get('fullName', '')).strip()
    password = str(data.get('password', '')).strip()

    if not username or not password:
        return jsonify({'success': False, 'message': 'Username and password are required.'}), 400

    if not full_name:
        full_name = f"Admin ({username})"

    conn = get_db_connection()
    cur = conn.cursor()

    cur.execute("SELECT id FROM admin_users WHERE username = ?", (username,))
    if cur.fetchone():
        conn.close()
        return jsonify({'success': False, 'message': f'Admin username "{username}" already exists. Please choose a different username.'}), 409

    cur.execute("INSERT INTO admin_users (username, password, full_name) VALUES (?, ?, ?)", (username, password, full_name))
    conn.commit()
    conn.close()

    return jsonify({
        'success': True,
        'message': 'Admin account created successfully.',
        'user': {'username': username, 'fullName': full_name, 'role': 'ADMIN'}
    })

# ================= REST API ENDPOINTS =================

@app.route('/api/students', methods=['GET'])
def get_all_students():
    """Returns list of all students with marks and SGPA."""
    return jsonify(STUDENTS)

@app.route('/api/student/<identifier>', methods=['GET'])
def get_student(identifier):
    """Returns a single student's complete marksheet by PRN or Roll Number."""
    identifier = identifier.strip()
    
    if identifier in STUDENTS_BY_PRN:
        return jsonify(STUDENTS_BY_PRN[identifier])
    
    if identifier.isdigit() and int(identifier) in STUDENTS_BY_ROLL:
        return jsonify(STUDENTS_BY_ROLL[int(identifier)])
    
    match = next((s for s in STUDENTS if identifier.lower() in s['name'].lower()), None)
    if match:
        return jsonify(match)

    return jsonify({'error': f'Student not found for identifier: {identifier}'}), 404

@app.route('/api/ranklist/<subject>', methods=['GET'])
def get_ranklist(subject):
    """
    Returns ranked list of all students.
    Supported subjects: 'overall', 'ads', 'ai', 'os'.
    """
    subj = subject.strip().lower()

    if subj in ['overall', 'all']:
        sorted_students = sorted(STUDENTS, key=lambda s: (s['totalMarks'], s['sgpa']), reverse=True)
        ranklist = []
        for idx, s in enumerate(sorted_students, 1):
            ranklist.append({
                'rank': idx,
                'roll': s['roll'],
                'prn': s['prn'],
                'name': s['name'],
                'div': s['div'],
                'totalMarks': s['totalMarks'],
                'percentage': s['percentage'],
                'sgpa': s['sgpa'],
                'status': s['status'],
                'earnedCredits': s['earnedCredits']
            })
        return jsonify(ranklist)

    elif subj in ['ads', 'ai', 'os']:
        sorted_students = sorted(STUDENTS, key=lambda s: s['subjects'][subj]['total'], reverse=True)
        ranklist = []
        for idx, s in enumerate(sorted_students, 1):
            sub_info = s['subjects'][subj]
            ranklist.append({
                'rank': idx,
                'roll': s['roll'],
                'prn': s['prn'],
                'name': s['name'],
                'div': s['div'],
                'subject': sub_info['name'],
                'shortName': sub_info['shortName'],
                'mse': sub_info['mse'],
                'ese': sub_info['ese'],
                'total': sub_info['total'],
                'grade': sub_info['grade'],
                'gradePoint': sub_info['gradePoint'],
                'sgpa': s['sgpa'],
                'status': s['status']
            })
        return jsonify(ranklist)

    return jsonify({'error': 'Invalid subject. Choose ads, ai, os, or overall.'}), 400

@app.route('/api/search', methods=['GET'])
def search_students():
    """Live search across students by name, PRN, or roll number."""
    q = request.args.get('q', '').strip().lower()
    if not q:
        return jsonify(STUDENTS[:10])

    results = [
        s for s in STUDENTS
        if q in s['name'].lower() or q in s['prn'] or q == str(s['roll'])
    ]
    return jsonify(results)

# ================= ADMIN STUDENT CRUD APIS =================

@app.route('/api/admin/student/add', methods=['POST'])
def add_student():
    """
    Admin API to add a new student with marks.
    Recalculates SGPA, grades, and class ranklists.
    """
    data = request.get_json(silent=True) or {}
    try:
        roll = int(data.get('roll', 0))
    except (ValueError, TypeError):
        return jsonify({'success': False, 'message': 'Roll Number must be a valid integer.'}), 400

    prn = str(data.get('prn', '')).strip()
    name = str(data.get('name', '')).strip()

    if roll <= 0 or not prn or not name:
        return jsonify({'success': False, 'message': 'Roll Number, PRN and Name are required.'}), 400

    # Check uniqueness
    if any(s['roll'] == roll for s in STUDENTS):
        return jsonify({'success': False, 'message': f'Roll Number {roll} already exists. Please choose a unique Roll Number.'}), 400

    if any(s['prn'].lower() == prn.lower() for s in STUDENTS):
        return jsonify({'success': False, 'message': f'PRN {prn} already exists. Please choose a unique PRN.'}), 400

    new_student = build_student_object(data)
    STUDENTS.append(new_student)
    recalculate_ranks()
    sync_all_storage()

    return jsonify({
        'success': True,
        'message': f'Student {name} (Roll {roll}) added successfully.',
        'student': new_student,
        'students': STUDENTS
    })


@app.route('/api/admin/student/modify', methods=['POST', 'PUT'])
def modify_student():
    """
    Admin API to modify existing student details and marks.
    Recalculates SGPA, grades, and class ranklists.
    """
    data = request.get_json(silent=True) or {}
    original_roll = data.get('originalRoll')
    original_prn = data.get('originalPrn')

    # Locate student by originalRoll or originalPrn or student id
    target = None
    if original_roll is not None:
        try:
            r = int(original_roll)
            target = next((s for s in STUDENTS if s['roll'] == r), None)
        except (ValueError, TypeError):
            pass

    if not target and original_prn:
        target = next((s for s in STUDENTS if s['prn'] == str(original_prn).strip()), None)

    if not target and 'id' in data:
        target = next((s for s in STUDENTS if s['id'] == data['id']), None)

    if not target:
        return jsonify({'success': False, 'message': 'Student to modify was not found.'}), 404

    try:
        new_roll = int(data.get('roll', target['roll']))
    except (ValueError, TypeError):
        return jsonify({'success': False, 'message': 'Roll Number must be an integer.'}), 400

    new_prn = str(data.get('prn', target['prn'])).strip()
    new_name = str(data.get('name', target['name'])).strip()

    if not new_prn or not new_name:
        return jsonify({'success': False, 'message': 'Name and PRN cannot be empty.'}), 400

    # If roll or prn changed, verify uniqueness against other students
    if new_roll != target['roll'] and any(s['roll'] == new_roll and s['id'] != target['id'] for s in STUDENTS):
        return jsonify({'success': False, 'message': f'Roll Number {new_roll} is already taken by another student.'}), 400

    if new_prn.lower() != target['prn'].lower() and any(s['prn'].lower() == new_prn.lower() and s['id'] != target['id'] for s in STUDENTS):
        return jsonify({'success': False, 'message': f'PRN {new_prn} is already taken by another student.'}), 400

    updated = build_student_object(data, existing_id=target['id'], existing_password=target.get('password', 'student123'))
    # Ensure password is kept intact and not modified by admin
    updated['password'] = target.get('password', 'student123')

    # Replace in STUDENTS list
    for idx, s in enumerate(STUDENTS):
        if s['id'] == target['id']:
            STUDENTS[idx] = updated
            break

    recalculate_ranks()
    sync_all_storage()

    return jsonify({
        'success': True,
        'message': f'Student {new_name} (Roll {new_roll}) updated successfully.',
        'student': updated,
        'students': STUDENTS
    })


@app.route('/api/admin/student/delete', methods=['POST', 'DELETE'])
def delete_student():
    """
    Admin API to delete a student record.
    Recalculates ranklists and updates databases.
    """
    data = request.get_json(silent=True) or {}
    roll = data.get('roll')
    prn = data.get('prn')
    student_id = data.get('id')

    target_idx = None
    for idx, s in enumerate(STUDENTS):
        if (roll is not None and s['roll'] == int(roll)) or \
           (prn is not None and s['prn'] == str(prn).strip()) or \
           (student_id is not None and s['id'] == student_id):
            target_idx = idx
            break

    if target_idx is None:
        return jsonify({'success': False, 'message': 'Student record to delete was not found.'}), 404

    deleted_student = STUDENTS.pop(target_idx)
    recalculate_ranks()
    sync_all_storage()

    return jsonify({
        'success': True,
        'message': f'Student {deleted_student["name"]} (Roll {deleted_student["roll"]}) deleted successfully.',
        'deletedRoll': deleted_student['roll'],
        'students': STUDENTS
    })

if __name__ == '__main__':
    print("=" * 60)
    print(" Vishwakarma Institute of Technology (VIT), Pune")
    print(" Semester III Examination Results Portal (Flask Backend)")
    print("=" * 60)
    print(" Web Portal: http://127.0.0.1:5000")
    print(" API Students: http://127.0.0.1:5000/api/students")
    print(" API Ranklist: http://127.0.0.1:5000/api/ranklist/ads")
    print("=" * 60)
    app.run(host='0.0.0.0', port=5000, debug=True)
