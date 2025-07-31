import React from 'react'
import logo from '/logomain.png'
import '../css/menu.css'
export default class Menu extends React.Component {
	render() {
		return (
			<div className="menu">
				<div className="showPanel" onClick={this.props.togglePanel}>
					<span class="more">
						<span class="bar"></span>
						<span class="bar"></span>
						<span class="bar"></span>
					</span>
				</div>
				<div className='logo-container'>
					<img src={logo} alt="logo" width="60px" className='logo-image' />
					<h1 className="logo-title">InfoCamiri</h1>
				</div>
			</div>
		)
	}
}
